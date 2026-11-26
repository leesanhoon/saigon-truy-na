# Game Brief: Sài Gòn Truy Nã

## In your words
tối muốn làm một tựa game lối chơi giống GTA6 và chơi trên web được không
ok làm giúp tôi chúng ta không copy chỉ là ý tưởng game thôi bối cảnh ở SG tên domain là gta.tanninh.id.vn

**Pitch:** Thả mình giữa Quận 1 Sài Gòn: đi bộ, nhảy lên bất kỳ xe máy hay ô tô nào, chạy phi vụ kiếm tiền và luồn hẻm cắt đuôi cảnh sát. *(provisional)*

**Genre:** thế giới mở hành động nhìn từ trên xuống (top-down open-world driving) *(provisional)*

**Controls:** WASD / mũi tên: đi bộ, lái xe; F: lên/xuống xe; Space: thắng tay (ôm cua, drift); Shift: chạy; H: còi; P: dừng; M: tiếng. Điện thoại: phím ảo trên màn hình (chơi ngang). *(provisional)*

**Question:** Một game thế giới mở kiểu GTA, nhìn từ trên xuống, bối cảnh Sài Gòn, chơi trên web có vui không?

**Hooks:** Sài Gòn đặc sệt: kẹt xe máy, bóp còi, tên đường thật của Quận 1, và hẻm nhỏ chỉ xe máy lọt — nơi cắt đuôi xe cảnh sát. *(provisional)*

**Intent:** soft or no failure — provisional: bị bắt hay nhập viện thì mất tiền và chơi tiếp, như thể loại này.

## Look and references
- Look: 2D nhìn thẳng từ trên xuống, màu nắng Sài Gòn: mái nhà ống đủ màu, bồn nước inox trên mái, vỉa hè gạch, hàng cây, xe máy đông nghịt với nón bảo hiểm; công trình nổi tiếng vẽ cách điệu (Chợ Bến Thành, Nhà thờ Đức Bà, tháp Bitexco, sông Sài Gòn). Mọi nhân vật và xe vẽ bằng code, không emoji. *(provisional)*
- References: ý tưởng thể loại GTA (thế giới mở, cướp xe, mức truy nã, phi vụ) — không chép nhân vật, bản đồ, tên hay nhiệm vụ của GTA. *(you said)*
- View: 2D · Camera: nhìn từ trên xuống, bám theo người chơi và nhìn trước theo hướng chạy. *(provisional)*

## First minute
Bạn đứng ở vỉa hè cạnh Chợ Bến Thành, xe máy đậu sẵn bên cạnh, xe cộ chạy ầm ầm. Ấn F lên xe, chạy vào vòng vàng gần đó: Cô Ba nhờ giao bánh mì. Chạy giao trong thời gian giới hạn, len qua dòng xe máy, nhận tiền thưởng đầu tiên.

## Challenge
Từ phi vụ 1 đã có đồng hồ đếm ngược trong dòng xe đông. Tông người đi đường hay cướp xe trước mặt cảnh sát thì có sao truy nã; sao càng nhiều càng nhiều xe cảnh sát đuổi, chậm lại cạnh cảnh sát là bị bắt (mất tiền). Phi vụ 3 đua giờ quanh Quận 1, phi vụ 4 bị 3 sao ngay từ đầu, phi vụ 5 phải cướp siêu xe và cắt đuôi rồi mới được vào gara.

## Core loop
- Nhận phi vụ ở vòng vàng → lấy xe phù hợp → chạy tới mục tiêu trước khi hết giờ
- Gây chuyện → bị truy nã → luồn hẻm, ra khỏi vùng tìm kiếm để cắt đuôi
- Kiếm tiền → phi vụ khó hơn mở ra

## Goal & fail state
- Thắng: xong 5 phi vụ, thành "Trùm Sài Gòn", rồi chơi tiếp tự do. Thua nhẹ: bị bắt hoặc nhập viện → mất 10% tiền, phi vụ thất bại, chơi tiếp.

## Features
- [ ] Thành phố Quận 1 có tên đường thật, hẻm chỉ xe máy qua được, sông Sài Gòn, công trình nổi tiếng
- [ ] Đi bộ, lên/cướp bất kỳ xe nào: xe máy, ô tô, taxi, xe buýt, xe cảnh sát, siêu xe; lái có thắng tay drift
- [ ] Giao thông đông xe máy chạy bên phải, dừng và bóp còi khi bị chặn; người đi bộ trên vỉa hè
- [ ] Mức truy nã 5 sao, xe cảnh sát đuổi, vùng tìm kiếm, bị bắt
- [ ] Xe hư hỏng, bốc khói, cháy nổ; máu người chơi, nhập viện
- [ ] 5 phi vụ: giao hàng, chở khách, đua giờ, cắt đuôi, cướp siêu xe
- [ ] HUD: tiền, sao, máu, bản đồ nhỏ, tên đường, mục tiêu và mũi tên chỉ hướng
- [ ] Phím ảo cho điện thoại

## Your systems
- mức truy nã và cảnh sát · in the slice *(guessed)*
- phi vụ · in the slice *(guessed)*

## Keep
-

## Avoid
- Không chép GTA: không nhân vật, tên, bản đồ, nhiệm vụ, logo hay giao diện của GTA *(you said)*
- Không súng, không máu me *(guessed: giữ game nhẹ nhàng, hợp chơi trên web)*

## Out of scope
- Chơi online, lưu game, súng đạn, mua bán nhà/xe, ngày đêm
- 3D

## Build order
1. Thành phố + lái xe + giao thông + truy nã + 5 phi vụ; thua mềm khi bị bắt/nhập viện, thắng khi xong 5 phi vụ.

---
**Kill condition:** nếu lái xe máy luồn dòng xe vẫn không thấy đã sau hai lần chỉnh. *(guessed)*

**Who it's for / what they feel:** người thích GTA, muốn chạy loạn Sài Gòn 10–20 phút trên trình duyệt. *(guessed)*

**Games you love / don't:** GTA6 (lối chơi) *(you said)*
