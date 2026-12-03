// Trang quản trị chỉ chứa một thẻ; không mở MQTT hay poll trạng thái như trang tổng quan.
export default function AdminPage({ children }) {
  return <main className="container-xl pt-3">{children}</main>;
}
