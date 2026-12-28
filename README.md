# Home-Ai

**Arden AI Office V30** là văn phòng 3D cho xưởng may với 17 vai trò AI. Chủ xưởng có thể giao việc, xem trạng thái và nghiệm thu kết quả. Kho mã này chứa ứng dụng, cấu trúc cơ sở dữ liệu và bộ kiểm thử. Dữ liệu ERP, hồ sơ khách hàng và kết nối của xưởng được giữ riêng.

## Cập nhật V30.1

Dashboard nhận diện đúng chỉ số tài chính và thời điểm đọc nguồn. Từ cảnh báo có thể mở thẳng đúng nhiệm vụ, kể cả nhiệm vụ cũ. Quá trình duyệt vẫn yêu cầu chủ xưởng xác nhận. Menu Vercel mở các mục Duyệt nhiệm vụ, Bảng điều hành và Sổ vận hành trong Office đã xác thực; dữ liệu thật không được sao chép lên Vercel.

## Vercel

Trong Vercel, nhập kho `phan14/Home-Ai` vào đúng nhóm, chọn nhánh `main` và giữ thư mục gốc của kho. Dùng cấu hình có sẵn trong `vercel.json`. Lệnh `npm run build:vercel` tạo trang công khai trong `web/`. Chạy `npm run test:vercel` để kiểm tra.

Bấm nhân viên trong cảnh 3D hoặc chọn người rồi bấm **Trò chuyện**. Liên kết `#chat/production` mở thẳng cuộc trò chuyện với AI Sản xuất. Mỗi vai trò có lịch sử riêng trong bộ nhớ của trang, xóa khi tải lại. Hỏi nhanh, tính mục tiêu theo ngày và ước tính cọc chạy trên thiết bị.

Với câu hỏi mở, chọn **Tải và hỏi trên máy** nếu muốn dùng Qwen 3 trực tiếp trong trình duyệt. Lần đầu tải khoảng 660 MB từ Hugging Face và jsDelivr. Dùng Wi-Fi và thiết bị đủ bộ nhớ. Mô hình chạy trong một Worker riêng, xử lý câu hỏi và tối đa hai lượt hỏi mô hình trên máy của cùng nhân viên. Tốc độ và khả năng lưu bộ nhớ đệm phụ thuộc vào thiết bị. Bấm **Tắt AI trên máy** để giải phóng mô hình. Câu trả lời chỉ để tham khảo. Người dùng có thể chọn **Sao chép câu hỏi** và **Mở ChatGPT** rồi dán để hỏi trong tài khoản hiện có. Nội dung không được gắn vào liên kết.

Phương án tùy chọn khác yêu cầu chủ tài khoản hoàn tất xác minh thanh toán của Vercel. Chỉ khi người dùng chọn **Đồng ý gửi AI** ở phần Vercel, hàm `api/chat.js` mới chuyển câu hỏi và tối đa ba lượt AI gần nhất của cùng vai trò qua Vercel AI Gateway đến NVIDIA Nemotron. Nhà cung cấp có thể lưu nội dung để cải thiện mô hình. Chỉ dùng thông tin chung. Máy chủ kiểm tra lại giá, dừng khi không xác nhận được mô hình miễn phí, không dùng mô hình thu phí dự phòng. Vercel xác thực máy chủ bằng OIDC. Không cần nhập khóa API vào web.

Dùng **Tra cứu ERP** hoặc **Giao việc** để mở Office riêng và đăng nhập với tư cách chủ xưởng. Liên kết chỉ chứa thao tác và vai trò. Nhập nội dung riêng tại đó. Mở liên kết không tạo, duyệt hay nghiệm thu nhiệm vụ.

Máy chủ, quyền truy cập, dữ liệu ERP, kết nối ChatGPT và lịch giám sát vẫn dùng chung Office riêng. Thư mục công khai chỉ gồm giao diện 3D, chat chung, thông tin vai trò và liên kết mở Office. Không đặt thư mục xuất bản thành `dist/`, thư mục gốc hay thư mục của máy chủ. Nếu triển khai cho một xưởng khác, thay địa chỉ đích trong `scripts/build-vercel.mjs` bằng địa chỉ Office riêng của xưởng đó.

## Chạy thử trên máy tính

Dùng Node.js 24 và npm. Mở terminal trong thư mục có `package.json` và chạy

```sh
npm run dev
```

Mở [http://127.0.0.1:5173](http://127.0.0.1:5173) bằng Chrome. Nhấn Ctrl+C để dừng. Bản thử dùng tài khoản mô phỏng và SQLite trong bộ nhớ. Dữ liệu thử mất đi khi tắt máy chủ. Thư viện Three.js và phần điều khiển đã có sẵn trong `app/vendor`. Không cần khóa API cho bản thử.

## Giao nhiệm vụ

1. Mở **Nhiệm vụ → Giao nhiệm vụ** hoặc chọn nhân viên trong văn phòng 3D.
2. Nhập yêu cầu, chọn **Xem lại nhiệm vụ** và kiểm tra người phụ trách cùng kênh xử lý.
3. Nhấn **Duyệt & giao việc**. Khi Office xác nhận, lưu mã nhiệm vụ để tra cứu. Nếu mất kết nối, chọn **Thử lại cùng mã**.
4. Trong **Điều phối AI**, nút **Tạo yêu cầu chờ duyệt** chỉ lưu nháp. Chủ xưởng cần duyệt riêng.
5. Trạng thái **Đã duyệt · chờ AI** cho biết nhiệm vụ đã vào hàng đợi. Để xử lý và trả kết quả cần một phiên ChatGPT đã kết nối với Office. Chủ xưởng nghiệm thu sau khi kiểm tra kết quả.

## Kiểm thử

```sh
npm test
```

Lệnh này tạo bản dựng thử rồi kiểm tra phân quyền, 17 vai trò, chat, hai hàng đợi, xử lý thử lại, báo cáo và các nghiệp vụ xưởng bằng dữ liệu giả lập. Mỗi lần chạy `npm test` hoặc `npm run dev` đều tạo lại `dist` theo cấu hình mẫu.

## Triển khai riêng

Máy chủ cần môi trường hỗ trợ Worker, D1 với liên kết `DB`, xác thực ở lớp máy chủ, MCP và các kết nối được cấp quyền. Máy chủ thử chỉ dùng trên máy cá nhân. GitHub Pages không chạy phần máy chủ hoặc hàng đợi.

- Sao chép `config.example.json` thành `config.local.json`. Điền mã dự án, mã kết nối, ID hai bảng tính và địa chỉ hộp thư đã được cấp quyền. Kiểm tra tên, cấu trúc bảng tính và tên miền được phép trong `worker/erp.js`, `worker/crm.js` và `worker/marketing.js`.
- Chạy `npm run build:private` sau khi kiểm thử. Lệnh này tạo bản riêng trong `dist` từ tệp cục bộ và mẫu `.openai/hosting.example.json`. Giữ cấu hình cục bộ và thư mục đầu ra ngoài Git. Một số định danh nguồn sẽ xuất hiện trong giao diện riêng, vì vậy cần giới hạn truy cập cho chủ xưởng.
- Chỉ lưu khóa và thông tin xác thực trong kho bí mật của môi trường chạy. Cấu hình mẫu không chứa khóa. Máy chủ phải xác thực danh tính trước khi chuyển tiếp yêu cầu, loại bỏ tiêu đề danh tính do khách gửi lên.
- Cấp quyền đọc cho các nguồn bên ngoài. Nhiệm vụ, kết quả và sổ vận hành được ghi trong Office. Cấu hình lịch ChatGPT và dữ liệu đang dùng trên Office không đi kèm kho mã nguồn.

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `app/` | Giao diện tiếng Việt, Three.js, chat, phân công và theo dõi công việc |
| `worker/` | API, MCP, báo cáo, kho, chi phí, nhân sự, điều phối chuyền và quản lý xét duyệt |
| `drizzle/` | Các bước tạo và cập nhật cấu trúc D1 |
| `scripts/` | Dựng ứng dụng, chạy thử và kiểm thử |

Xem thêm [hướng dẫn nghiệp vụ](HUONG-DAN.md) và [giấy phép Three.js](app/vendor/THREE-LICENSE.txt).
