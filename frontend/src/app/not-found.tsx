import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">
        404
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">
        Không tìm thấy trang
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
      >
        Về trang chủ
      </Link>
    </div>
  );
}
