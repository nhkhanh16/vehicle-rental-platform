import Link from "next/link";

export default function SignInRequired({
  next,
  loginPath = "/login",
}: {
  next: string;
  loginPath?: string;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 text-center text-sm text-slate-600">
      <p>Vui lòng đăng nhập để tiếp tục.</p>
      <Link
        href={`${loginPath}?${new URLSearchParams({ next })}`}
        className="mt-3 inline-block rounded-xl bg-emerald-600 px-4 py-2 font-medium text-white"
      >
        Đăng nhập
      </Link>
    </div>
  );
}
