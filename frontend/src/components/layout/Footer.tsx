import Link from "next/link";
import { CarFront } from "lucide-react";

const LINK_GROUPS = [
  {
    title: "Khám phá",
    links: [
      { href: "/vehicles", label: "Danh sách xe" },
      { href: "/#khu-vuc", label: "Tìm xe theo thành phố" },
      { href: "/#huong-dan", label: "Hướng dẫn thuê xe" },
    ],
  },
  {
    title: "Tài khoản và hỗ trợ",
    links: [
      { href: "/bookings", label: "Quản lý chuyến đi" },
      { href: "/profile", label: "Hồ sơ của tôi" },
      { href: "/terms", label: "Điều khoản dịch vụ" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-emerald-100 bg-[#edf8f3] text-slate-700">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-24 pt-9 sm:gap-10 lg:grid-cols-[1fr_1.5fr] lg:pb-16 lg:pt-11">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg text-lg font-bold tracking-tight text-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 text-white">
              <CarFront className="h-5 w-5" aria-hidden="true" />
            </span>
            GoRide
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-slate-600">
            Tìm xe tự lái theo khu vực, xem giá và quản lý chuyến thuê trên GoRide.
          </p>
        </div>
        <nav aria-label="Liên kết cuối trang" className="grid grid-cols-2 gap-4 sm:gap-8">
          {LINK_GROUPS.map(({ title, links }) => (
            <div key={title}>
              <h2 className="font-semibold text-emerald-950">{title}</h2>
              <ul className="mt-3 space-y-2.5 text-sm">
                {links.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className="rounded-sm hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
