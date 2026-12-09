package com.nhkhanh.backend.service;

import com.nhkhanh.backend.config.VnpayProperties;
import com.nhkhanh.backend.dto.AdminPaymentSummaryResponse;
import com.nhkhanh.backend.dto.AdminTransactionResponse;
import com.nhkhanh.backend.dto.HostEarningItemResponse;
import com.nhkhanh.backend.dto.PaymentRequest;
import com.nhkhanh.backend.dto.PaymentResponse;
import com.nhkhanh.backend.dto.VnpayCreateResponse;
import com.nhkhanh.backend.dto.VnpayResultResponse;
import com.nhkhanh.backend.entity.AvailabilityBlockReason;
import com.nhkhanh.backend.entity.Booking;
import com.nhkhanh.backend.entity.BookingStatus;
import com.nhkhanh.backend.entity.BookingStatusLog;
import com.nhkhanh.backend.entity.PaymentTransaction;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.VehicleAvailabilityBlock;
import com.nhkhanh.backend.entity.VehicleStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import com.nhkhanh.backend.repository.BookingRepository;
import com.nhkhanh.backend.repository.BookingStatusLogRepository;
import com.nhkhanh.backend.repository.PaymentTransactionRepository;
import com.nhkhanh.backend.repository.VehicleAvailabilityBlockRepository;
import com.nhkhanh.backend.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PaymentService {
    private static final ZoneId VNPAY_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final BigDecimal COMMISSION_RATE = new BigDecimal("0.15");
    private static final DateTimeFormatter VNPAY_TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    private final PaymentTransactionRepository payments;
    private final BookingRepository bookings;
    private final VehicleRepository vehicles;
    private final VehicleAvailabilityBlockRepository blocks;
    private final BookingStatusLogRepository statusLogs;
    private final NotificationService notifications;
    private final PromotionService promotions;
    private final VnpayProperties vnpay;

    public boolean isVnpayEnabled() {
        return vnpay.isConfigured();
    }

    @Transactional(readOnly = true)
    public java.util.List<PaymentResponse> listPending() {
        return payments.findPendingWithActiveHold(PaymentTransaction.Status.PENDING, BookingService.now())
                .stream().map(PaymentResponse::fromEntity).toList();
    }


    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PaymentResponse createMock(PaymentRequest request, Long renterId) {
        Long bookingId = request.bookingId();
        Booking booking = bookings.findOwnedForUpdate(bookingId, renterId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        String key = "MOCK-DEPOSIT-" + bookingId;
        PaymentTransaction existing = payments.findByIdempotencyKey(key).orElse(null);
        if (existing != null && existing.getStatus() == PaymentTransaction.Status.COMPLETED) {
            return PaymentResponse.fromEntity(existing);
        }

        lockVehicle(booking);
        LocalDateTime now = BookingService.now();
        requireActiveHold(booking, now);
        if (booking.getOnlineHoldAmount().signum() <= 0) {
            throw new BookingConflictException("This booking does not require a deposit");
        }
        if (existing != null) {
            if (existing.getStatus() != PaymentTransaction.Status.PENDING) {
                throw new BookingConflictException("This payment is no longer pending");
            }
            return PaymentResponse.fromEntity(existing);
        }

        PaymentTransaction payment = payments.save(new PaymentTransaction(booking, request.gateway(), key, now));
        return PaymentResponse.fromEntity(payment);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PaymentResponse confirmMock(Long paymentId, User administrator) {
        Long bookingId = payments.findBookingId(paymentId)
                .orElseThrow(() -> paymentNotFound(paymentId));
        Booking booking = bookings.findForUpdate(bookingId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        PaymentTransaction payment = payments.findById(paymentId)
                .filter(transaction -> transaction.getGateway() == PaymentTransaction.Gateway.MOCK)
                .orElseThrow(() -> paymentNotFound(paymentId));

        var receipt = new DepositReceipt("MOCK-" + paymentId, payment.getAmount());
        return completeDeposit(booking, payment, receipt, administrator);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public VnpayCreateResponse createVnpayPayment(Long bookingId, Long renterId, String clientIp) {
        if (!vnpay.isConfigured()) {
            throw new ResourceNotFoundException("VNPay payment is not configured");
        }
        Booking booking = bookings.findOwnedForUpdate(bookingId, renterId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        if (payments.existsByBookingIdAndTypeAndStatus(
                bookingId, PaymentTransaction.Type.RESERVATION_PAYMENT, PaymentTransaction.Status.COMPLETED)) {
            throw new BookingConflictException("This booking deposit has already been paid");
        }

        lockVehicle(booking);
        LocalDateTime now = BookingService.now();
        VehicleAvailabilityBlock hold = requireActiveHold(booking, now);
        if (booking.getOnlineHoldAmount().signum() <= 0) {
            throw new BookingConflictException("This booking does not require a deposit");
        }

        String txnRef = "BK" + bookingId + "T" + System.currentTimeMillis();
        String key = "VNPAY-" + txnRef;
        PaymentTransaction payment = payments.save(
                new PaymentTransaction(booking, PaymentTransaction.Gateway.VNPAY, key, now));

        ZonedDateTime createAt = ZonedDateTime.now(VNPAY_ZONE);
        long holdMinutes = Math.max(1, Math.min(15, Duration.between(now, hold.getExpiresAt()).toMinutes() + 1));
        ZonedDateTime expireAt = createAt.plusMinutes(holdMinutes);

        Map<String, String> params = new LinkedHashMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", vnpay.getTmnCode());
        params.put("vnp_Amount", booking.getOnlineHoldAmount().multiply(BigDecimal.valueOf(100)).toBigInteger().toString());
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", txnRef);
        params.put("vnp_OrderInfo", "Thanh toan coc don " + booking.getBookingCode());
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", vnpay.getReturnUrl());
        params.put("vnp_IpAddr", (clientIp == null || clientIp.isBlank()) ? "127.0.0.1" : clientIp);
        params.put("vnp_CreateDate", VNPAY_TIME.format(createAt));
        params.put("vnp_ExpireDate", VNPAY_TIME.format(expireAt));

        String paymentUrl = VnpayCodec.buildPaymentUrl(vnpay.getPayUrl(), params, vnpay.getHashSecret());
        return new VnpayCreateResponse(payment.getId(), bookingId, txnRef, payment.getAmount(), paymentUrl);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public VnpayResultResponse verifyVnpayReturn(Map<String, String> params, Long renterId) {
        if (!vnpay.isConfigured()) {
            throw new ResourceNotFoundException("VNPay payment is not configured");
        }
        if (!VnpayCodec.verifySignature(params, vnpay.getHashSecret())) {
            throw new BookingConflictException("Chữ ký VNPay không hợp lệ");
        }
        if (!Objects.equals(vnpay.getTmnCode(), params.get("vnp_TmnCode"))) {
            throw new BookingConflictException("Mã terminal VNPay không khớp");
        }
        String txnRef = params.get("vnp_TxnRef");
        if (txnRef == null || txnRef.isBlank()) {
            throw new BookingConflictException("Thiếu mã giao dịch VNPay");
        }
        String key = "VNPAY-" + txnRef;
        Long bookingId = payments.findBookingIdByIdempotencyKey(key)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found for txnRef: " + txnRef));
        Booking booking = bookings.findOwnedForUpdate(bookingId, renterId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        PaymentTransaction payment = payments.findByIdempotencyKey(key)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found for txnRef: " + txnRef));

        BigDecimal paidAmount = parseVnpayAmount(params.get("vnp_Amount"));
        if (paidAmount == null || paidAmount.compareTo(payment.getAmount()) != 0) {
            throw new BookingConflictException("Số tiền thanh toán VNPay không khớp");
        }

        String responseCode = params.getOrDefault("vnp_ResponseCode", "");
        String txStatus = params.getOrDefault("vnp_TransactionStatus", "");
        String gatewayTxId = resolveVnpayTxId(params, txnRef);

        if ("00".equals(responseCode) && "00".equals(txStatus)) {
            if (payment.getStatus() != PaymentTransaction.Status.COMPLETED) {
                completeDeposit(booking, payment, new DepositReceipt(gatewayTxId, paidAmount), booking.getRenter());
            }
            return new VnpayResultResponse(payment.getId(), booking.getId(), booking.getStatus(), payment.getStatus(),
                    txnRef, payment.getGatewayTransactionId(), payment.getAmount(), responseCode,
                    "Thanh toán cọc VNPay thành công");
        }

        if (payment.getStatus() == PaymentTransaction.Status.PENDING) {
            payment.fail();
        }
        return new VnpayResultResponse(payment.getId(), booking.getId(), booking.getStatus(), payment.getStatus(),
                txnRef, gatewayTxId, payment.getAmount(), responseCode,
                "Thanh toán VNPay không thành công (mã " + responseCode + ")");
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Map<String, String> handleVnpayIpn(Map<String, String> params) {
        if (!vnpay.isConfigured() || !VnpayCodec.verifySignature(params, vnpay.getHashSecret())) {
            return vnpayIpnResponse("97", "Invalid Signature");
        }
        if (!Objects.equals(vnpay.getTmnCode(), params.get("vnp_TmnCode"))) {
            return vnpayIpnResponse("01", "Order not found");
        }
        String txnRef = params.get("vnp_TxnRef");
        if (txnRef == null || txnRef.isBlank()) {
            return vnpayIpnResponse("01", "Order not found");
        }
        String key = "VNPAY-" + txnRef;
        Long bookingId = payments.findBookingIdByIdempotencyKey(key).orElse(null);
        if (bookingId == null) {
            return vnpayIpnResponse("01", "Order not found");
        }
        Booking booking = bookings.findForUpdate(bookingId).orElse(null);
        PaymentTransaction payment = payments.findByIdempotencyKey(key).orElse(null);
        if (booking == null || payment == null) {
            return vnpayIpnResponse("01", "Order not found");
        }

        BigDecimal paidAmount = parseVnpayAmount(params.get("vnp_Amount"));
        if (paidAmount == null || paidAmount.compareTo(payment.getAmount()) != 0) {
            return vnpayIpnResponse("04", "Invalid Amount");
        }
        if (payment.getStatus() == PaymentTransaction.Status.COMPLETED) {
            return vnpayIpnResponse("02", "Order already confirmed");
        }

        String responseCode = params.get("vnp_ResponseCode");
        String txStatus = params.get("vnp_TransactionStatus");
        if ("00".equals(responseCode) && "00".equals(txStatus)) {
            try {
                String gatewayTxId = resolveVnpayTxId(params, txnRef);
                completeDeposit(booking, payment, new DepositReceipt(gatewayTxId, paidAmount), booking.getRenter());
                return vnpayIpnResponse("00", "Confirm Success");
            } catch (BookingConflictException exception) {
                return vnpayIpnResponse("99", exception.getMessage());
            }
        }

        if (payment.getStatus() == PaymentTransaction.Status.PENDING) {
            payment.fail();
        }
        return vnpayIpnResponse("00", "Confirm Success");
    }

    private BigDecimal parseVnpayAmount(String rawAmount) {
        if (rawAmount == null || rawAmount.isBlank()) {
            return null;
        }
        try {
            return new BigDecimal(rawAmount).movePointLeft(2);
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private String resolveVnpayTxId(Map<String, String> params, String fallbackTxnRef) {
        String txNo = params.get("vnp_TransactionNo");
        return (txNo == null || txNo.isBlank()) ? fallbackTxnRef : txNo;
    }

    private Map<String, String> vnpayIpnResponse(String code, String message) {
        return Map.of("RspCode", code, "Message", message);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PaymentResponse quickMockDeposit(Long bookingId, Long renterId) {
        Booking booking = bookings.findOwnedForUpdate(bookingId, renterId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        if (payments.existsByBookingIdAndTypeAndStatus(
                bookingId, PaymentTransaction.Type.RESERVATION_PAYMENT, PaymentTransaction.Status.COMPLETED)) {
            throw new BookingConflictException("This booking deposit has already been paid");
        }

        lockVehicle(booking);
        LocalDateTime now = BookingService.now();
        requireActiveHold(booking, now);
        if (booking.getOnlineHoldAmount().signum() <= 0) {
            throw new BookingConflictException("This booking does not require a deposit");
        }

        String key = "MOCK-DEPOSIT-" + bookingId;
        PaymentTransaction existing = payments.findByIdempotencyKey(key).orElse(null);
        PaymentTransaction payment;
        if (existing != null && existing.getStatus() == PaymentTransaction.Status.PENDING) {
            payment = existing;
        } else {
            String uniqueKey = existing == null ? key : key + "-" + System.currentTimeMillis();
            payment = payments.save(new PaymentTransaction(booking, PaymentTransaction.Gateway.MOCK, uniqueKey, now));
        }

        String mockTxId = "MOCK-" + System.currentTimeMillis();
        return completeDeposit(booking, payment, new DepositReceipt(mockTxId, payment.getAmount()), booking.getRenter());
    }

    @Transactional(readOnly = true)
    public List<HostEarningItemResponse> listHostEarnings(Long hostId) {
        List<Booking> completedBookings = bookings.findAllByVehicleHostIdAndStatusOrderByCreatedAtDescIdDesc(
                hostId, BookingStatus.COMPLETED);
        if (completedBookings.isEmpty()) {
            return List.of();
        }
        List<Long> bookingIds = completedBookings.stream().map(Booking::getId).toList();
        Map<Long, PaymentTransaction> payoutByBooking = payments
                .findAllByBookingIdInAndTypeOrderByIdDesc(bookingIds, PaymentTransaction.Type.HOST_PAYOUT)
                .stream()
                .collect(Collectors.toMap(
                        tx -> tx.getBooking().getId(),
                        Function.identity(),
                        (first, second) -> first
                ));

        return completedBookings.stream().map(booking -> {
            BigDecimal payoutAmount = calculatePayoutAmount(booking);
            PaymentTransaction payout = payoutByBooking.get(booking.getId());
            String payoutStatus = payout != null
                    ? payout.getStatus().name()
                    : (payoutAmount.signum() > 0 ? "ELIGIBLE" : "NOT_APPLICABLE");
            String title = booking.getVehicle().getCarModel().getBrandName() + " "
                    + booking.getVehicle().getCarModel().getModelName();
            return new HostEarningItemResponse(
                    booking.getId(),
                    booking.getBookingCode(),
                    title,
                    booking.getPickupTime(),
                    booking.getReturnTime(),
                    booking.getTotalAmount(),
                    booking.getOnlineHoldAmount(),
                    booking.getDirectPayAmount(),
                    booking.getPlatformFee(),
                    payoutAmount,
                    payoutStatus,
                    payout != null ? payout.getId() : null,
                    payout != null ? payout.getGateway() : null,
                    payout != null ? payout.getGatewayTransactionId() : null
            );
        }).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PaymentResponse requestHostPayout(Long bookingId, Long hostId) {
        Booking booking = bookings.findHostOwnedForUpdate(bookingId, hostId)
                .orElseThrow(() -> bookingNotFound(bookingId));
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new BookingConflictException("Chỉ có thể yêu cầu rút tiền cho chuyến đi đã hoàn tất");
        }
        String key = "PAYOUT-BK" + bookingId;
        PaymentTransaction existing = payments.findByIdempotencyKey(key).orElse(null);
        if (existing != null) {
            return PaymentResponse.fromEntity(existing);
        }

        BigDecimal payoutAmount = calculatePayoutAmount(booking);
        if (payoutAmount.signum() <= 0) {
            throw new BookingConflictException("Đơn này không có số dư cần chi trả cho chủ xe");
        }
        PaymentTransaction payout = payments.save(PaymentTransaction.hostPayout(
                booking, booking.getVehicle().getHost(), payoutAmount, key, BookingService.now()));
        return PaymentResponse.fromEntity(payout);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public AdminPaymentSummaryResponse getAdminSummary() {
        BigDecimal totalInflow = payments.sumAmountByTypeAndStatus(
                PaymentTransaction.Type.RESERVATION_PAYMENT, PaymentTransaction.Status.COMPLETED);
        BigDecimal escrowHeld = bookings.sumOnlineHoldByStatusIn(
                List.of(BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS));
        List<PaymentTransaction.Type> outflowTypes = List.of(
                PaymentTransaction.Type.RESERVATION_REFUND, PaymentTransaction.Type.HOST_PAYOUT);
        BigDecimal recordedRefunds = payments.sumAmountByTypeAndStatus(
                PaymentTransaction.Type.RESERVATION_REFUND, PaymentTransaction.Status.COMPLETED);
        BigDecimal recordedHostPayouts = payments.sumAmountByTypeAndStatus(
                PaymentTransaction.Type.HOST_PAYOUT, PaymentTransaction.Status.COMPLETED);
        BigDecimal totalOutflowCompleted = recordedRefunds.add(recordedHostPayouts);
        BigDecimal totalOutflowPending = payments.sumAmountByTypeInAndStatus(
                outflowTypes, PaymentTransaction.Status.PENDING);
        var unrequested = bookings.summarizeUnrequestedPayouts(COMMISSION_RATE);
        long pendingPayoutCount = payments.countByTypeAndStatus(
                PaymentTransaction.Type.HOST_PAYOUT, PaymentTransaction.Status.PENDING);
        BigDecimal netRevenue = totalInflow
                .subtract(totalOutflowCompleted)
                .subtract(totalOutflowPending)
                .subtract(escrowHeld)
                .subtract(unrequested.getAmount());
        return new AdminPaymentSummaryResponse(
                totalInflow, escrowHeld, totalOutflowCompleted, totalOutflowPending, netRevenue,
                recordedRefunds, recordedHostPayouts, unrequested.getAmount(), unrequested.getBookingCount(),
                pendingPayoutCount);
    }

    @Transactional(readOnly = true)
    public List<AdminTransactionResponse> listAdminTransactions(
            String typeFilter, String statusFilter, String bookingCode, String gatewayTxId) {
        PaymentTransaction.Type type = parseTypeFilter(typeFilter);
        PaymentTransaction.Status status = parseStatusFilter(statusFilter);
        String codeNeedle = normalizeFilter(bookingCode);
        String txNeedle = normalizeFilter(gatewayTxId);

        return payments.findLedger(type, status).stream()
                .filter(tx -> codeNeedle == null || (tx.getBooking().getBookingCode() != null
                        && tx.getBooking().getBookingCode().toLowerCase(Locale.ROOT).contains(codeNeedle)))
                .filter(tx -> txNeedle == null || (tx.getGatewayTransactionId() != null
                        && tx.getGatewayTransactionId().toLowerCase(Locale.ROOT).contains(txNeedle)))
                .map(AdminTransactionResponse::fromEntity)
                .toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PaymentResponse approvePayoutManual(Long txId, String customGatewayTxId, User admin) {
        PaymentTransaction tx = payments.findForUpdate(txId)
                .orElseThrow(() -> paymentNotFound(txId));
        String ref = (customGatewayTxId != null && !customGatewayTxId.isBlank())
                ? customGatewayTxId.trim()
                : "SETTLE-BK" + tx.getBooking().getId();
        return completePayout(tx, PaymentTransaction.Gateway.MOCK, ref, admin);
    }

    @Transactional(readOnly = true)
    public VnpayCreateResponse createAdminPayoutVnpay(Long txId, String clientIp) {
        if (!vnpay.isConfigured()) {
            throw new ResourceNotFoundException("VNPay payment is not configured");
        }
        PaymentTransaction tx = payments.findForUpdate(txId)
                .orElseThrow(() -> paymentNotFound(txId));
        if (tx.getType() != PaymentTransaction.Type.HOST_PAYOUT) {
            throw new BookingConflictException("Giao dịch này không phải lệnh chi trả chủ xe");
        }
        if (tx.getStatus() == PaymentTransaction.Status.COMPLETED) {
            throw new BookingConflictException("Lệnh chi trả này đã hoàn tất trước đó");
        }
        if (tx.getStatus() != PaymentTransaction.Status.PENDING) {
            throw new BookingConflictException("Lệnh chi trả không ở trạng thái chờ duyệt");
        }

        String txnRef = "PAYOUT" + txId + "T" + System.currentTimeMillis();
        ZonedDateTime createAt = ZonedDateTime.now(VNPAY_ZONE);
        ZonedDateTime expireAt = createAt.plusMinutes(15);

        Map<String, String> params = new LinkedHashMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", vnpay.getTmnCode());
        params.put("vnp_Amount", tx.getAmount().multiply(BigDecimal.valueOf(100)).toBigInteger().toString());
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", txnRef);
        params.put("vnp_OrderInfo", "Chi tra chu xe don " + tx.getBooking().getBookingCode());
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", vnpay.getAdminPayoutReturnUrl());
        params.put("vnp_IpAddr", (clientIp == null || clientIp.isBlank()) ? "127.0.0.1" : clientIp);
        params.put("vnp_CreateDate", VNPAY_TIME.format(createAt));
        params.put("vnp_ExpireDate", VNPAY_TIME.format(expireAt));

        String paymentUrl = VnpayCodec.buildPaymentUrl(vnpay.getPayUrl(), params, vnpay.getHashSecret());
        return new VnpayCreateResponse(tx.getId(), tx.getBooking().getId(), txnRef, tx.getAmount(), paymentUrl);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public VnpayResultResponse verifyAdminPayoutVnpayReturn(Map<String, String> params, User admin) {
        if (!vnpay.isConfigured()) {
            throw new ResourceNotFoundException("VNPay payment is not configured");
        }
        if (!VnpayCodec.verifySignature(params, vnpay.getHashSecret())) {
            throw new BookingConflictException("Chữ ký VNPay không hợp lệ");
        }
        if (!Objects.equals(vnpay.getTmnCode(), params.get("vnp_TmnCode"))) {
            throw new BookingConflictException("Mã terminal VNPay không khớp");
        }
        String txnRef = params.get("vnp_TxnRef");
        Long txId = parsePayoutTxId(txnRef);
        if (txId == null) {
            throw new BookingConflictException("Mã tham chiếu chi trả VNPay không hợp lệ");
        }

        PaymentTransaction tx = payments.findForUpdate(txId)
                .orElseThrow(() -> paymentNotFound(txId));
        if (tx.getType() != PaymentTransaction.Type.HOST_PAYOUT) {
            throw new BookingConflictException("Giao dịch này không phải lệnh chi trả chủ xe");
        }

        BigDecimal paidAmount = parseVnpayAmount(params.get("vnp_Amount"));
        if (paidAmount == null || paidAmount.compareTo(tx.getAmount()) != 0) {
            throw new BookingConflictException("Số tiền chi trả VNPay không khớp");
        }

        String responseCode = params.getOrDefault("vnp_ResponseCode", "");
        String txStatus = params.getOrDefault("vnp_TransactionStatus", "");
        String gatewayTxId = resolveVnpayTxId(params, txnRef);

        if ("00".equals(responseCode) && "00".equals(txStatus)) {
            completePayout(tx, PaymentTransaction.Gateway.VNPAY, gatewayTxId, admin);
            return new VnpayResultResponse(tx.getId(), tx.getBooking().getId(), tx.getBooking().getStatus(),
                    tx.getStatus(), txnRef, tx.getGatewayTransactionId(), tx.getAmount(), responseCode,
                    "Chi trả chủ xe qua VNPay thành công");
        }

        return new VnpayResultResponse(tx.getId(), tx.getBooking().getId(), tx.getBooking().getStatus(),
                tx.getStatus(), txnRef, gatewayTxId, tx.getAmount(), responseCode,
                "Giao dịch chi trả VNPay chưa hoàn tất (mã " + responseCode + ")");
    }

    private PaymentResponse completePayout(PaymentTransaction tx, PaymentTransaction.Gateway gateway,
                                           String gatewayTransactionId, User admin) {
        if (tx.getType() != PaymentTransaction.Type.HOST_PAYOUT) {
            throw new BookingConflictException("Giao dịch này không phải lệnh chi trả chủ xe");
        }
        if (tx.getStatus() == PaymentTransaction.Status.COMPLETED) {
            return PaymentResponse.fromEntity(tx);
        }
        if (tx.getStatus() != PaymentTransaction.Status.PENDING) {
            throw new BookingConflictException("Lệnh chi trả không ở trạng thái chờ duyệt");
        }
        tx.complete(gateway, gatewayTransactionId);
        Booking booking = tx.getBooking();
        notifications.create(
                booking.getVehicle().getHost(),
                "PAYOUT_COMPLETED",
                "Đã chi trả doanh thu chuyến đi",
                "Khoản quyết toán cho đơn " + booking.getBookingCode() + " đã được chi trả (" + gatewayTransactionId + ").",
                "BOOKING",
                booking.getId()
        );
        return PaymentResponse.fromEntity(tx);
    }

    private BigDecimal calculatePayoutAmount(Booking booking) {
        BigDecimal commission = booking.getTotalAmount()
                .multiply(COMMISSION_RATE)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal net = booking.getOnlineHoldAmount().subtract(commission);
        return net.signum() > 0 ? net : BigDecimal.ZERO;
    }

    private Long parsePayoutTxId(String txnRef) {
        if (txnRef == null || !txnRef.startsWith("PAYOUT")) {
            return null;
        }
        int sep = txnRef.indexOf('T', 6);
        if (sep <= 6) {
            return null;
        }
        try {
            return Long.parseLong(txnRef.substring(6, sep));
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private PaymentTransaction.Type parseTypeFilter(String raw) {
        String normalized = normalizeFilter(raw);
        if (normalized == null) {
            return null;
        }
        return switch (normalized.toUpperCase(Locale.ROOT)) {
            case "DEPOSIT", "RESERVATION_PAYMENT" -> PaymentTransaction.Type.RESERVATION_PAYMENT;
            case "REFUND", "RESERVATION_REFUND" -> PaymentTransaction.Type.RESERVATION_REFUND;
            case "HOST_PAYOUT" -> PaymentTransaction.Type.HOST_PAYOUT;
            default -> throw new IllegalArgumentException("Loại giao dịch không hợp lệ: " + raw);
        };
    }

    private PaymentTransaction.Status parseStatusFilter(String raw) {
        String normalized = normalizeFilter(raw);
        if (normalized == null) {
            return null;
        }
        try {
            return PaymentTransaction.Status.valueOf(normalized.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Trạng thái giao dịch không hợp lệ: " + raw);
        }
    }

    private String normalizeFilter(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return raw.trim().toLowerCase(Locale.ROOT);
    }

    private PaymentResponse completeDeposit(Booking booking, PaymentTransaction payment,
                                            DepositReceipt receipt, User changedBy) {
        if (payment.getType() != PaymentTransaction.Type.RESERVATION_PAYMENT
                || receipt.amount().compareTo(payment.getAmount()) != 0
                || receipt.amount().compareTo(booking.getOnlineHoldAmount()) != 0) {
            throw new BookingConflictException("Deposit does not match the booking payment");
        }
        if (payment.getStatus() == PaymentTransaction.Status.COMPLETED
                && receipt.gatewayTransactionId().equals(payment.getGatewayTransactionId())) {
            return PaymentResponse.fromEntity(payment);
        }
        if (payment.getStatus() != PaymentTransaction.Status.PENDING) {
            throw new BookingConflictException("This payment is no longer pending");
        }

        lockVehicle(booking);
        // Serialize an expiring promotion hold with new bookings on other vehicles.
        promotions.lockForDeposit(booking.getPromotion());
        LocalDateTime now = BookingService.now();
        VehicleAvailabilityBlock hold = requireActiveHold(booking, now);
        payment.complete(receipt.gatewayTransactionId());
        booking.confirmDeposit(now);
        hold.confirmReservation();
        notifications.create(booking.getRenter(), "BOOKING_CONFIRMED", "??n thu? ?? ???c x?c nh?n",
                "C?c m? ph?ng ?? ???c x?c nh?n cho " + booking.getBookingCode(), "BOOKING", booking.getId());
        notifications.create(booking.getVehicle().getHost(), "BOOKING_CONFIRMED", "C? chuy?n thu? ?? x?c nh?n",
                "C? th? t?o h?p ??ng cho " + booking.getBookingCode(), "BOOKING", booking.getId());
        statusLogs.save(new BookingStatusLog(booking, BookingStatus.PENDING_PAYMENT, changedBy,
                "Deposit confirmed via " + payment.getGateway(), now));
        return PaymentResponse.fromEntity(payment);
    }

    private void lockVehicle(Booking booking) {
        // Use the same vehicle lock as booking creation before checking the hold deadline.
        vehicles.lockForBooking(booking.getVehicle().getId())
                .orElseThrow(() -> new BookingConflictException("Vehicle is unavailable for this booking"));
    }

    private VehicleAvailabilityBlock requireActiveHold(Booking booking, LocalDateTime now) {
        if (booking.getStatus() != BookingStatus.PENDING_PAYMENT) {
            throw new BookingConflictException("This booking is no longer awaiting payment");
        }
        if (booking.getVehicle().getStatus() != VehicleStatus.ACTIVE) {
            throw new BookingConflictException("Vehicle is unavailable for this booking");
        }
        return blocks.findFirstByBookingIdAndBlockReasonOrderByIdDesc(booking.getId(), AvailabilityBlockReason.BOOKING_HOLD)
                .filter(hold -> hold.getExpiresAt() != null && hold.getExpiresAt().isAfter(now))
                .orElseThrow(() -> new BookingConflictException("Đã hết thời gian giữ chỗ. Vui lòng chọn lại lịch thuê."));
    }

    private ResourceNotFoundException bookingNotFound(Long id) {
        return new ResourceNotFoundException("Booking not found with id: " + id);
    }

    private ResourceNotFoundException paymentNotFound(Long id) {
        return new ResourceNotFoundException("Payment not found with id: " + id);
    }

    private record DepositReceipt(String gatewayTransactionId, BigDecimal amount) {
    }
}
