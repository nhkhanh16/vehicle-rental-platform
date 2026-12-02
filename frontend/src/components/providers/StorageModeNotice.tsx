import { DEMO_MODE } from "@/services/demoMode";

export default function StorageModeNotice() {
  return (
    <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
      {DEMO_MODE
        ? "Chế độ demo. Dữ liệu chỉ lưu trên trình duyệt này, các khoản thanh toán là mô phỏng."
        : "Xe, chuyến đi và các nghiệp vụ chưa kết nối đang dùng dữ liệu mô phỏng trên trình duyệt này."}
    </p>
  );
}
