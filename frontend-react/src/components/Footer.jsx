const REPO_URL = 'https://github.com/TienPMT/iot-rack-server-monitor';

// Chân trang một dòng, mờ như dòng chú thích dưới biển ga.
export default function Footer() {
  return (
    <footer className="site-footer">
      Bài tập lớn Internet of Things · Trường ĐH Công Thương TP.HCM
      {' · '}
      <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
        Mã nguồn
      </a>
    </footer>
  );
}
