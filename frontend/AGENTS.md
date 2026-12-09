# Quy tắc giao diện GoRide

Áp dụng khi thêm hoặc sửa màn hình, component, nội dung hiển thị và CSS trong `frontend/`. GoRide dùng Next.js, Tailwind CSS, Geist và biểu tượng Lucide. Ưu tiên component đang có và áp dụng các quy tắc dưới đây trong phạm vi màn hình đang sửa.

## Đánh giá giao diện hiện tại

- **Trang công khai** đã có hướng thiết kế rõ với navbar xanh mint sáng, nền trung tính, ảnh xe gắn với chuyến đi và thanh tìm kiếm nổi bật. Đây là mẫu tham chiếu cho các trang hướng đến khách thuê.
- **Nút và bề mặt** còn lệch giữa trang chủ, đăng nhập, chi tiết đơn và quản trị. Nút chính đang dùng cả `emerald-600`, `emerald-700` và màu zinc, trong khi bo góc thẻ và viền trường nhập thay đổi theo từng màn hình. Khi chạm vào thành phần tương đương, dùng cùng kiểu nút, viền và trạng thái focus.
- **Khả năng thao tác** đã được chú ý ở trình chiếu và bộ lọc xe. Một số trường nhập chỉ đổi màu viền khi focus, còn chữ chú thích trên thẻ xe dùng xám khá nhạt. Khi sửa các thành phần này, làm rõ focus và tăng độ tương phản chữ.
- **Quản trị** có sidebar riêng, thẻ thống kê và bảng giao dịch phù hợp với công việc đối soát. Chuẩn hóa nhãn tiếng Việt, màu trạng thái và thứ tự hành động để dễ quét dữ liệu.

## Màu sắc, chữ và bố cục

| Thành phần | Quy ước |
| --- | --- |
| Nền và bề mặt | Nền trang `zinc-50`, thẻ và trường nhập `white`. Dùng viền `slate-200` hoặc `zinc-200` theo bố cục hiện có. |
| Chữ | Trang công khai dùng `slate-900` cho tiêu đề và `slate-600` cho nội dung phụ. Bố cục quản trị có thể dùng cặp `zinc-900` và `zinc-600`. Giữ Geist Sans cho giao diện, Geist Mono cho mã đơn hoặc mã đối soát. |
| Hành động chính | `bg-emerald-700 text-white hover:bg-emerald-800`. Dùng nút trắng có viền cho thao tác phụ và liên kết cho việc chuyển trang. |
| Điểm nhấn | Dùng mint nhạt cho navbar, footer và thanh tìm kiếm theo các component hiện có. Giữ xanh đậm cho các điểm nhấn nhỏ. |
| Trạng thái | Emerald cho thành công hoặc đã xác nhận, amber cho đang chờ hoặc cảnh báo, rose cho lỗi hoặc thao tác hủy, slate cho thông tin trung tính. Luôn kèm nhãn chữ. |

- Giữ một `h1` mô tả mục đích màn hình. Dùng `text-2xl` cho tiêu đề trang nghiệp vụ và `text-3xl sm:text-4xl lg:text-5xl` cho hero. Nội dung và trường nhập thường dùng `text-sm` hoặc `text-base`.
- Tham chiếu `mx-auto max-w-6xl px-4` ở các trang công khai rộng, `max-w-4xl` ở checkout và `max-w-md` ở đăng nhập. Dùng `gap-4` hoặc `gap-6` cho nhóm nội dung, `rounded-xl` cho nút và trường nhập, `rounded-2xl` cho thẻ hoặc modal, `rounded-3xl` cho hero.
- Dùng viền nhẹ cho thẻ dữ liệu. Dành bóng đổ rõ hơn cho thành phần nổi như thanh tìm kiếm, menu và modal.

## Trang chủ và điều hướng

- **Navbar** dùng nền mint sáng, viền xanh trên cùng, logo GoRide và nút đăng nhập rõ ràng. Trên desktop, bố trí thương hiệu, điều hướng và tài khoản thành ba nhóm. Trên điện thoại, giữ logo và tài khoản ở hàng đầu, liên kết chính ở hàng dưới. Đánh dấu trang hiện tại bằng chữ, màu và `aria-current`.
- **Hero** giữ tiêu đề và CTA ổn định trong lúc ảnh đổi. Dùng ảnh xe chân thực, có một vài chi tiết chuyến đi như vali, đường ven biển hoặc điểm dừng. Bố cục cần chừa khoảng thoáng và giữ xe trong khung cắt ở desktop lẫn mobile. Bảng màu hiện có gồm mint `#dcf6eb`, kem `#f5f1e8` và xanh lam nhạt `#e2f2f4`.
- **Trình chiếu** tự chuyển sau 6 giây theo cấu hình hiện tại. Giữ các nút ảnh trước, ảnh sau, chọn ảnh và tạm dừng hoặc phát. Rê chuột hoặc chọn ảnh bằng chuột vẫn cho phép tự chạy tiếp. Tạm dừng khi người dùng điều hướng các nút bằng bàn phím. Tắt tự chạy mặc định khi hệ điều hành yêu cầu giảm chuyển động.
- **Tìm xe** giữ thứ tự **Thành phố → Nhận xe → Trả xe → Tìm xe**. Xếp dọc khi màn hình hẹp. Giữ giá trị đã nhập khi ảnh đổi và khi điều hướng từ danh sách sang chi tiết xe. Hiển thị lỗi giờ nhận hoặc trả gần các trường liên quan.
- **Footer** nhóm các liên kết theo **Khám phá** và **Tài khoản và hỗ trợ**. Giữ đường dẫn Điều khoản dịch vụ dễ tìm. Chừa vùng cho nút Trợ lý AI ở góc dưới, đặc biệt trên mobile.

## Danh sách xe, biểu mẫu và trạng thái

- Dùng lại `VehicleCard` cho danh sách công khai. Mỗi thẻ có ảnh đại diện, tên xe, khu vực, thông số chính, giá theo ngày và đánh giá khi có dữ liệu. Duy trì khung ảnh ổn định cho cả ảnh thật và ảnh dự phòng. Ảnh tĩnh trang chủ dùng `next/image` và khai báo `sizes` theo bố cục.
- Mỗi nhóm thao tác có một nút chính, đặt tên theo hành động như **Tìm xe**, **Tạo đơn đặt xe**, **Ký hợp đồng** hoặc **Gửi yêu cầu rút tiền**. Dùng `Link` cho điều hướng và `button` cho hành động. Khi đang gửi, cập nhật nhãn hoặc trạng thái chờ và khóa nút để tránh gửi lặp. Yêu cầu xác nhận trước khi hủy đơn hoặc duyệt chi, kèm hậu quả trực tiếp.
- Mỗi trường có nhãn nhìn thấy được và liên kết với input. Trên giao diện công khai, ưu tiên vùng chạm khoảng 44 px cho điều khiển mới. Dùng `focus-visible` hoặc vòng focus tương phản cho mọi điều khiển, đặc biệt khi lớp CSS thay thế outline mặc định.
- Chuẩn bị trạng thái **đang tải**, **trống**, **lỗi** và **thành công** cho thao tác lấy hoặc ghi dữ liệu. Khi có thể, giữ bộ lọc hoặc nội dung đã nhập để người dùng thử lại. Dùng `role="status"` cho cập nhật thường và `role="alert"` cho lỗi cần chú ý. Ưu tiên hệ thống toast hiện có nếu kết quả cần thông báo ở cấp trang.
- Viết tiếng Việt có dấu, dùng nhãn nghiệp vụ thay cho mã enum. Dùng các hàm định dạng hiện có trong [format.ts](src/utils/format.ts) cho tiền và ngày giờ. Trên checkout và đơn thuê, trình bày riêng tiền thuê, phụ thu, phí giao, tiền cọc và phần trả trực tiếp. Lấy con số và trạng thái từ báo giá hoặc API đang được dùng. Các thao tác mô phỏng phải có nhãn rõ như **Thanh toán nhanh (Test)**.

## Quản trị và modal

- Giữ bố cục quản trị có sidebar, tiêu đề màn hình, bộ lọc và kết quả. Thẻ thống kê ưu tiên số liệu và đơn vị. Với bảng dài, đặt cuộn ngang trong khung bảng trên mobile để trang vẫn vừa màn hình. Căn phải các cột tiền khi thêm bảng mới.
- Dùng dialog có tiêu đề, nút đóng, hỗ trợ Escape và quản lý focus khi mở hoặc đóng. Modal mới có thể tham khảo `AiAssistant`. Nút chỉ có biểu tượng cần tên dễ hiểu qua `aria-label`. Modal Trợ lý AI hiện dùng thông báo đang chuẩn bị.

## Kiểm tra khi sửa giao diện

- Kiểm tra màn hình hẹp khoảng 360 px và desktop khoảng 1440 px. Xem lại tràn ngang, ảnh bị cắt, chữ dài, focus, vị trí CTA và thành phần nổi che nội dung.
- Thử bằng bàn phím và kiểm tra độ tương phản theo WCAG AA, tối thiểu 4,5:1 cho chữ thường và 3:1 cho chữ lớn. Với trình chiếu, thử chuyển tự động, chọn ảnh, dừng hoặc phát và chế độ giảm chuyển động.
- Với luồng biểu mẫu, kiểm tra gửi thành công, lỗi từ API, trạng thái đang gửi và giữ dữ liệu khi thử lại. Với màn hình theo vai trò, kiểm tra hành động hiển thị đúng cho khách thuê, chủ xe hoặc quản trị viên.

## Component tham chiếu

- Trang chủ và tìm xe [page.tsx](src/app/(main)/page.tsx), [HomeHero](src/components/home/HomeHero.tsx) và [VehicleCard](src/components/vehicles/VehicleCard.tsx).
- Điều hướng và hỗ trợ [Navbar](src/components/layout/Navbar.tsx), [Footer](src/components/layout/Footer.tsx) và [AiAssistant](src/components/layout/AiAssistant.tsx).
- Bố cục nghiệp vụ [Checkout](src/app/(main)/bookings/checkout/page.tsx), [AdminLayoutShell](src/components/layout/AdminLayoutShell.tsx) và [Thanh toán quản trị](src/app/admin/payments/page.tsx).
