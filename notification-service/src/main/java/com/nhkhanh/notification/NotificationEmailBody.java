package com.nhkhanh.notification;

import org.springframework.web.util.HtmlUtils;

record NotificationEmailBody(String plainText, String html) {
    private static final String FOOTER = "GoRide gửi email này tự động khi có cập nhật liên quan đến tài khoản của bạn.";
    private static final String TEMPLATE = """
            <!doctype html>
            <html lang="vi">
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1">
              <title>%1$s</title>
            </head>
            <body style="margin:0;padding:0;background:#f2f6f4;">
              <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="background:#f2f6f4;">
                <tr><td align="center" style="padding:24px 12px;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0"
                         style="max-width:600px;border:1px solid #d8e7df;border-radius:12px;background:#fff;font-family:Arial,sans-serif;color:#18332a;">
                    <tr><td style="padding:18px 24px;background:#e3f4eb;border-radius:12px 12px 0 0;font-size:22px;font-weight:bold;color:#16634b;">GoRide</td></tr>
                    <tr><td style="padding:24px;">
                      <h1 style="margin:0 0 14px;font-size:24px;line-height:1.35;">%1$s</h1>
                      <p style="margin:0 0 20px;font-size:16px;line-height:1.6;overflow-wrap:anywhere;">%2$s</p>
                      <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">
                        <tr><td style="padding:14px 16px;border-left:4px solid #278368;background:#edf7f2;">
                          <h2 style="margin:0 0 6px;font-size:16px;">Bước tiếp theo</h2>
                          <p style="margin:0;font-size:15px;line-height:1.6;">%3$s</p>
                        </td></tr>
                      </table>
                    </td></tr>
                    <tr><td style="padding:16px 24px;border-top:1px solid #d8e7df;font-size:13px;line-height:1.5;color:#52645c;">%4$s</td></tr>
                  </table>
                </td></tr>
              </table>
            </body>
            </html>
            """;

    static NotificationEmailBody from(NotificationEvent event) {
        String nextStep = switch (event.eventType()) {
            case "BOOKING_CONFIRMED" -> "Mở chi tiết đơn trên GoRide để kiểm tra lịch nhận xe và theo dõi hợp đồng trước giờ giao xe.";
            case "CONTRACT_AGREED" -> "Mở hợp đồng trong chi tiết đơn để xem trạng thái xác nhận của hai bên. GoRide hiển thị số điện thoại liên hệ sau khi cả hai đã đồng ý hợp đồng.";
            case "BOOKING_CANCELLED" -> "Lịch nhận và trả xe của đơn này đã được hủy. Nếu đơn đã đặt cọc, bạn có thể xem thông tin xử lý tiền cọc trong chi tiết đơn.";
            case "PAYOUT_COMPLETED" -> "Vào mục Doanh thu & Rút tiền chủ xe để xem khoản quyết toán. Dùng mã giao dịch trong thông báo khi cần đối chiếu.";
            default -> "Mở mục Thông báo trên GoRide để xem chi tiết cập nhật.";
        };
        String content = event.content().replace("\r\n", "\n").replace('\r', '\n');
        String plainText = "GoRide\n\n" + event.title() + "\n\n" + content
                + "\n\nBước tiếp theo\n" + nextStep + "\n\n" + FOOTER;
        String html = TEMPLATE.formatted(HtmlUtils.htmlEscape(event.title()),
                HtmlUtils.htmlEscape(content).replace("\n", "<br>"),
                HtmlUtils.htmlEscape(nextStep), HtmlUtils.htmlEscape(FOOTER));
        return new NotificationEmailBody(plainText, html);
    }
}
