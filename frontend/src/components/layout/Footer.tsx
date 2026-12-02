import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-zinc-500 sm:flex-row">
        <span>GoRide</span>
        <div className="flex items-center gap-4">
          <Link href="/vehicles" className="hover:text-zinc-900">
            Danh sách xe
          </Link>
        </div>
      </div>
    </footer>
  );
}
