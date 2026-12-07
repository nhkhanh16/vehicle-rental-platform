import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Điều khoản dịch vụ | GoRide",
  description: "Điều kiện xác minh hồ sơ, báo giá, đặt cọc, hủy đơn và bàn giao xe trên GoRide.",
};

const TERMS = [
  {
    title: "Tài khoản và hồ sơ",
    paragraphs: [
      "Người thuê cung cấp thông tin chính xác và gửi CCCD, bằng lái phù hợp còn hiệu lực trong mục Hồ sơ. Cả hai giấy tờ cần được duyệt trước khi đặt xe.",
      "Ảnh giấy tờ được lưu riêng. Chủ hồ sơ, quản trị viên và nhân viên được phân quyền có thể xem để xác minh.",
    ],
  },
  {
    title: "Báo giá và đặt cọc",
    paragraphs: [
      "Báo giá hiển thị tiền thuê, phụ thu cuối tuần, phí giao xe nếu có, tiền cọc và phần còn lại. Tỷ lệ cọc mặc định là 30% và có thể thay đổi theo xe. Khách trả phần còn lại cho chủ xe theo đơn.",
      "Đơn cần đặt cọc được giữ lịch tối đa 15 phút. Kiểm tra trạng thái đơn trước khi tiếp tục ký hợp đồng.",
    ],
  },
  {
    title: "Hủy đơn và hoàn cọc",
    paragraphs: [
      "Với đơn đã đặt cọc và chưa bàn giao, hệ thống ghi nhận hoàn toàn bộ cọc nếu chủ xe hủy. Khi khách thuê hủy, hệ thống tính thời gian còn lại theo phút trọn vẹn và ghi nhận hoàn toàn bộ cọc nếu còn ít nhất 24 giờ 1 phút trước giờ nhận xe. Nếu hủy muộn hơn mốc này, hệ thống giữ lại cọc.",
      "Trong phiên bản thử nghiệm, bản ghi hoàn cọc chỉ phản ánh trạng thái trong hệ thống. VNPay Sandbox và Thanh toán nhanh dùng để kiểm thử.",
    ],
  },
  {
    title: "Ký hợp đồng và giao nhận",
    paragraphs: [
      "Sau khi đơn được xác nhận, hai bên xem và ký hợp đồng trên trang chi tiết đơn. Kiểm tra địa điểm, thời gian, tình trạng xe, số km và mức nhiên liệu trước khi xác nhận biên bản nhận hoặc trả xe.",
      "Nếu có chênh lệch về thời gian, địa điểm hoặc tình trạng xe, hai bên cần ghi lại nội dung ngay khi bàn giao. Giữ mã đơn và biên bản để đối chiếu.",
    ],
  },
];

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <header className="rounded-2xl border border-emerald-100 bg-emerald-50 px-6 py-7 sm:px-8 sm:py-9">
        <h1 className="text-3xl font-bold tracking-tight text-emerald-950 sm:text-4xl">Điều khoản dịch vụ</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-700 sm:text-base">
          Thông tin cần biết trước khi đặt xe, thanh toán cọc và bàn giao xe trên GoRide.
        </p>
      </header>
      <div className="mt-7 rounded-2xl border border-slate-200 bg-white px-6 sm:px-8">
        {TERMS.map(({ title, paragraphs }) => (
          <section key={title} className="border-b border-slate-200 py-6 last:border-b-0">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-2.5 text-sm leading-relaxed text-slate-700">{paragraph}</p>
            ))}
          </section>
        ))}
      </div>
      <Link href="/vehicles" className="mt-6 inline-flex rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900">
        Xem danh sách xe
      </Link>
    </article>
  );
}
