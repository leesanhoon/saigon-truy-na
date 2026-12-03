# Sài Gòn Truy Nã

Thả mình giữa Quận 1 Sài Gòn: đi bộ, nhảy lên bất kỳ xe máy hay ô tô nào, chạy phi vụ kiếm tiền và luồn hẻm cắt đuôi cảnh sát.

**▶ Chơi ngay trên trình duyệt: https://gta.tanninh.id.vn** (máy tính và điện thoại, không cần cài)

<p align="center">
<img src="prototypes/saigon-truy-na/evidence/play.png" width="48%" alt="Sài Gòn Truy Nã">
<img src="prototypes/saigon-truy-na/evidence/phone.png" width="48%" alt="Sài Gòn Truy Nã">
</p>

- **Thể loại:** Thế giới mở hành động nhìn từ trên xuống (2D canvas), lấy ý tưởng thể loại GTA, không sao chép
- **Điều khiển:** WASD/mũi tên đi, lái · F lên/xuống xe · Space thắng tay · Shift chạy · H còi · P dừng · M tiếng. Điện thoại: phím ảo, cầm ngang.
- **Công nghệ:** HTML5 + JavaScript thuần, không cần build; deploy GitHub Pages.

## Chạy local

```bash
git clone https://github.com/leesanhoon/saigon-truy-na
cd saigon-truy-na
python3 -m http.server 8000   # mở http://localhost:8000
```

## Cấu trúc

- `prototypes/saigon-truy-na/` — mã nguồn game (`index.html`, `game.js`, ...) và ảnh chụp kiểm thử trong `evidence/`
- `design/game-brief.md` — bản mô tả game một trang: ý tưởng, lối chơi, tính năng
- `.claude/`, `studio-tests/` — bộ công cụ [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) (MIT) dùng để dựng game

Bản README gốc của bộ công cụ: [docs/STUDIO-README.md](docs/STUDIO-README.md).
