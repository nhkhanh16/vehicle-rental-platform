package com.nhkhanh.backend.ai.tools;

import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Provides official GoRide rental policies, pricing/deposit rules, personal document requirements,
 * cancellation/refund rules, and step-by-step website guides based on verified backend rules.
 */
@Component
public class RentalPolicyTools {

    private static final Map<String, String> POLICY_SECTIONS = new LinkedHashMap<>();

    static {
        POLICY_SECTIONS.put("KYC_ACCOUNT", """
                [Đăng ký, đăng nhập và xác minh giấy tờ cá nhân]
                - Tài khoản mới mặc định là khách thuê, kể cả khi tạo qua Google. Đăng nhập tại /login bằng số điện thoại hoặc Google. Để cho thuê xe, vào Xe của tôi, chọn Đăng ký làm chủ xe rồi gửi họ tên, số điện thoại và địa chỉ liên hệ. Chủ xe vẫn có thể thuê xe của người khác bằng cùng tài khoản.
                - Trước khi tạo đơn đặt xe, khách thuê bắt buộc phải vào mục Hồ sơ (/profile) để gửi ảnh mặt trước và mặt sau của Căn cước công dân (CCCD) và Bằng lái xe còn hiệu lực (số giấy tờ từ 9 đến 15 chữ số).
                - Cả CCCD và Bằng lái xe phải được Quản trị viên/Nhân viên duyệt (trạng thái APPROVED) và chưa hết hạn thì mới đặt xe được.
                - Chỉ chủ hồ sơ, Nhân viên (STAFF) và Quản trị viên (ADMIN) được xem ảnh giấy tờ cá nhân để xác minh.""");

        POLICY_SECTIONS.put("BOOKING_DEPOSIT_PRICING", """
                [Báo giá, Tính tiền, Đặt cọc & Giữ chỗ]
                - Thời gian nhận xe phải ở tương lai và thời gian trả xe phải sau thời gian nhận xe (tính theo múi giờ Việt Nam Asia/Ho_Chi_Minh).
                - Số ngày tính tiền làm tròn lên theo từng khối 24 giờ (ví dụ 25 giờ được tính 2 ngày).
                - Phụ thu cuối tuần (Thứ 7, Chủ Nhật) được tính theo % phụ thu cuối tuần của từng xe trên giá thuê ngày cơ bản.
                - Hình thức nhận xe: Tự nhận tại địa điểm của chủ xe (SELF_PICKUP, miễn phí giao) hoặc Giao xe tận nơi (DELIVERY) nếu chủ xe hỗ trợ (tính phí theo km thực tế nhân đơn giá giao xe/km trong bán kính tối đa của xe).
                - Chi phí ngoài hạn mức: mỗi xe có giới hạn km/ngày (mặc định 300 km/ngày), phí vượt km và phí trả xe trễ theo giờ (overtimeHourlyFee) do chủ xe quy định trong bảng giá xe.
                - Tiền cọc giữ chỗ mặc định là 30% tổng tiền đơn (hoặc theo tỷ lệ đặt cọc riêng của xe). Phần tiền còn lại khách thuê thanh toán trực tiếp cho chủ xe theo đơn.
                - Sau khi tạo đơn ở trạng thái Chờ thanh toán (PENDING_PAYMENT), hệ thống giữ lịch xe tối đa 15 phút để khách hoàn tất đặt cọc.""");

        POLICY_SECTIONS.put("PAYMENT", """
                [Thanh toán đặt cọc]
                - Sau khi tạo đơn trên trang chi tiết xe (/vehicles/{id}) -> chuyển tới /bookings/checkout hoặc trang chi tiết đơn (/bookings/{id}), khách tiến hành thanh toán tiền cọc giữ chỗ trong vòng 15 phút.
                - Nền tảng hỗ trợ đặt cọc qua VNPay. Môi trường thử nghiệm dùng VNPay Sandbox.
                - Khi thanh toán cọc thành công, đơn chuyển sang trạng thái Đã xác nhận (CONFIRMED) và lịch xe được giữ chính thức.""");

        POLICY_SECTIONS.put("CANCELLATION_REFUND", """
                [Chính sách hủy đơn & Hoàn cọc]
                - Đơn ở trạng thái Chờ thanh toán (PENDING_PAYMENT): khách thuê có thể hủy đơn bất kỳ lúc nào; giữ chỗ hết hiệu lực ngay.
                - Đơn đã xác nhận (CONFIRMED, đã đặt cọc và chưa bàn giao):
                  + Nếu chủ xe hủy đơn: hệ thống ghi nhận hoàn lại 100% tiền cọc cho khách thuê.
                  + Nếu khách thuê hủy đơn trước giờ nhận xe lớn hơn 24 giờ (tính theo phút trọn vẹn, tức còn ít nhất 24 giờ 1 phút): được hoàn 100% tiền cọc.
                  + Nếu khách thuê hủy đơn trong vòng 24 giờ trước giờ nhận xe: không được hoàn lại tiền cọc.
                - Đơn đã bắt đầu chuyến đi (IN_PROGRESS) hoặc đã hoàn tất (COMPLETED) không thể hủy qua nút hủy tự động.""");

        POLICY_SECTIONS.put("CONTRACT_HANDOVER", """
                [Hợp đồng & Bàn giao xe]
                - Sau khi đơn chuyển sang CONFIRMED, chủ xe tạo Hợp đồng thuê xe (ghi nhận loại tài sản thế chấp: tiền mặt, xe máy + giấy tờ, hoặc không thế chấp).
                - Cả chủ xe và khách thuê cùng xem và ký xác nhận hợp đồng trên trang chi tiết đơn (/bookings/{id}).
                - Trước khi nhận xe (CHECK_IN) và trả xe (CHECK_OUT), hai bên kiểm tra và xác nhận biên bản bàn giao gồm: số công-tơ-mét (ODO), mức nhiên liệu (%) và ghi chú tình trạng xe.
                - Sau khi hoàn tất chuyến đi (COMPLETED), khách thuê có thể gửi đánh giá (rating và nhận xét) cho xe.""");

        POLICY_SECTIONS.put("RENTER_GUIDE", """
                [Hướng dẫn sử dụng dành cho Khách thuê (Renter)]
                1. Tìm xe: Vào Trang chủ (/) hoặc Danh sách xe (/vehicles), lọc theo thành phố, thời gian nhận/trả, kiểu dáng, hộp số, nhiên liệu, số chỗ hoặc từ khóa.
                2. Xem chi tiết & Báo giá: Chọn xe (/vehicles/{id}) để xem thông số, tiện nghi, bảng giá, đánh giá và ước tính tiền thuê.
                3. Xác minh giấy tờ cá nhân. Đăng nhập, vào Hồ sơ (/profile) tải lên CCCD và bằng lái xe, rồi chờ quản trị viên hoặc nhân viên duyệt.
                4. Đặt xe & Đặt cọc: Chọn thời gian, hình thức nhận/giao xe, tạo đơn và thanh toán tiền cọc trong vòng 15 phút.
                5. Ký hợp đồng & Nhận xe: Vào Chuyến đi (/bookings) -> chọn đơn để ký hợp đồng và xác nhận biên bản nhận/trả xe.""");

        POLICY_SECTIONS.put("HOST_GUIDE", """
                [Hướng dẫn sử dụng dành cho Chủ xe (Host)]
                1. Tạo tài khoản hoặc đăng nhập, sau đó mở Xe của tôi (/host/vehicles) và đăng ký làm chủ xe bằng thông tin liên hệ.
                2. Đăng xe cho thuê: Vào mục Chủ xe (/host/vehicles), nhập biển số, chọn dòng xe, năm sản xuất, màu sắc, địa chỉ/tọa độ nhận xe, tiện nghi, ảnh xe và cấu hình bảng giá (giá ngày, phụ thu cuối tuần, giới hạn km, phí vượt km, phí giao xe, tỷ lệ cọc).
                3. Duyệt xe: Xe mới tạo có trạng thái PENDING và cần Admin/Staff duyệt thành ACTIVE mới hiển thị cho khách tìm kiếm. Nếu bị REJECTED, chủ xe có thể chỉnh sửa và gửi duyệt lại.
                4. Quản lý lịch & Trạng thái xe: Có thể tạm chuyển xe sang MAINTENANCE/INACTIVE (nếu không vướng đơn đang giữ chỗ) hoặc khóa khoảng thời gian bận trên lịch xe.
                5. Quản lý đơn & Bàn giao: Theo dõi đơn đã xác nhận, tạo & ký hợp đồng, lập biên bản giao nhận (CHECK_IN/CHECK_OUT) và theo dõi doanh thu tại /host/earnings.""");
    }

    @Tool(description = "Tra cứu chính sách thuê xe chính thức và hướng dẫn sử dụng website GoRide (xác minh giấy tờ cá nhân, báo giá, đặt cọc, thanh toán, hủy đơn, hoàn cọc, hợp đồng, bàn giao, hướng dẫn khách thuê và chủ xe).")
    public Map<String, String> getRentalPolicies(
            @ToolParam(required = false, description = "Chủ đề cần tra cứu: ALL, KYC_ACCOUNT, BOOKING_DEPOSIT_PRICING, PAYMENT, CANCELLATION_REFUND, CONTRACT_HANDOVER, RENTER_GUIDE, HOST_GUIDE") String topic
    ) {
        if (topic == null || topic.isBlank() || "ALL".equalsIgnoreCase(topic.trim())) {
            return POLICY_SECTIONS;
        }
        String key = topic.trim().toUpperCase(Locale.ROOT);
        if (POLICY_SECTIONS.containsKey(key)) {
            return Map.of(key, POLICY_SECTIONS.get(key));
        }
        return POLICY_SECTIONS;
    }
}
