# Hướng dẫn nghiệp vụ Arden AI Office V30

Để chạy bản thử, xem [README](README.md). Các thao tác với dữ liệu thật cần kết nối riêng của chủ xưởng.

## V7 — Điều hành hôm nay
- Mở mục “Điều hành hôm nay”. Dữ liệu ERP và Marketing là các báo cáo ChatGPT đã lưu trong kho riêng của Office. Mỗi nguồn có thời điểm đọc; quá 24 giờ sẽ được đánh dấu cũ.
- Cảnh báo dựa trên các chỉ số nhận được (sát hạn, báo trễ, công nợ, VAT chưa thấy khóa, chênh lệch giao). Chỉ là dấu hiệu cần đối chiếu, không khẳng định sai. Không thay dữ liệu nguồn hoặc tự phát sinh nhiệm vụ.
- Nút “Chuẩn bị việc” điền nội dung nháp trong Điều phối AI. Chủ xưởng lưu, duyệt rồi ChatGPT mới nhận; kết quả lại cần nghiệm thu.
- CRM đọc theo yêu cầu với các số tổng hợp tối đa 200 dòng; không lưu danh sách liên hệ tại bảng điều hành. Mục lịch sử lấy tối đa 14 báo cáo ERP đã lưu, không nội suy ngày thiếu.
- Các lịch ChatGPT hiện hữu giữ nguyên. Tool MCP get_executive_overview chỉ đọc báo cáo đã lưu và hàng đợi Office, không đọc lại hệ thống ngoài.

## V8 — Quản lý vận hành xưởng
- Mở “Vận hành xưởng”. Nhấn “Đọc ERP thực tế” để tải 9 bảng đã kiểm tra của bản sao ERP và lưu bản đọc gần nhất trong kho riêng của Office. Kết nối chỉ đọc; không sửa dữ liệu nguồn. Nếu lỗi hoặc chưa được cấp quyền, bản đọc cũ không bị xóa.
- Đơn đang mở được đối chiếu với bảng Lệnh sản xuất. Hạn đã qua theo ngày và số ngày trễ ERP là hai tín hiệu khác nhau. Đơn có giao đủ hoặc trạng thái đã giao không đưa vào phân bổ; lệnh trùng/chưa khớp tách riêng. Các vùng đọc giới hạn tối đa dòng 1000; báo khi grid dài hơn.
- Lập lịch dự kiến khi chủ xưởng nhập số tổ và sản lượng/tổ/ngày. Bỏ Chủ nhật; loại đơn chưa cọc mặc định. Đây là kịch bản, chưa tính năng lực riêng từng mẫu, thời gian đổi mẫu hoặc thiếu nguyên liệu. Không tự đổi ERP.
- Nguyên liệu: số sản phẩm theo chất liệu không phải kg/mét vải. Phiếu nhận vải và tồn thành phẩm tách riêng; lượng thiếu tính theo định mức và số lượng có sẵn do chủ xưởng nhập.
- Giá thành: đối chiếu doanh thu thực tế W trước VAT, phiên bản duy nhất, đủ 9 khoản chi phí, tổng phí và loại ghi nhận thực tế. Khi thiếu hoặc mâu thuẫn, để trống lợi nhuận. Có kịch bản tính chi phí do chủ xưởng nhập, không lưu vào ERP.
- Tool MCP get_operations_snapshot đọc bản đã lưu; save_operations_snapshot nhận dữ liệu thật đã chiếu cột và bỏ thông tin khách hàng, tối đa 24 giờ. Lịch báo cáo ERP/Marketing cũ không bị sửa; bản chi tiết V8 được làm mới theo thao tác đọc.

### V9 — Sổ vận hành nội bộ (chủ xưởng)
- Vào **Sổ vận hành**. Tồn đầu theo kiểm kê thật, từng mã/tên/đơn vị. Duyệt trước khi nhập kho; xuất kho theo mã đơn chưa hoàn tất từ bản ERP mới trong 24 giờ. Không cho phép duyệt xuất âm và không hủy phiếu nếu làm sai số dư.
- Ghi sản lượng mỗi công đoạn, tổ, ngày, mã đơn. Không cộng sản lượng các công đoạn khác nhau. Chỉ báo cáo số đã duyệt.
- Nhập đủ 9 khoản chi phí theo chứng từ (0 chỉ khi không phát sinh); một bản duyệt mỗi mã. Chỉ chốt đơn đã giao có SL giao và doanh thu W; nếu ERP cũ hoặc đổi dữ liệu, ngừng hiện lợi nhuận. Muốn thay thế, hủy bản cũ có lý do rồi ghi bản mới.
- Sổ nội bộ tách riêng ERP và Arden_ChiPhi; không ghi Sheets, không phát hành chứng từ, không cộng chồng chi phí từ hai nguồn. Các bản ghi lưu D1 theo tài khoản; không có số liệu mẫu.
- Vào Điều hành hôm nay xem số nháp/đã duyệt; AI có công cụ đọc tổng hợp sổ, không được tự duyệt. Lịch báo cáo đã có được giữ nguyên. Nhật ký hiển thị 250 bản gần nhất (nháp ưu tiên); tổng hợp vẫn tính bản đã duyệt trong kho dữ liệu.

### V10 — Trung tâm giám sát xưởng 24/7
- Mở **Giám sát 24/7** để xem lần kiểm tra nguồn, giờ Việt Nam, nhóm dấu hiệu, dự báo, báo cáo ChatGPT và 24 lượt gần nhất. Mỗi lượt nhập ERP xác minh mới sẽ tự tính quy tắc giám sát; nháp công việc được gộp theo nhóm và không tự phê duyệt. Lần đọc lỗi không xóa bản đọc tốt. Quá 2 giờ hoặc lỗi nguồn thì phải kiểm tra lại.
- Lịch cloud ChatGPT: mỗi giờ, chạy cả ngày lẫn đêm khi website đóng; mỗi ngày từ 08:00 VN lập báo cáo riêng V10; xử lý chỉ nhiệm vụ V10 đã được duyệt, tối đa 3 mỗi lượt. Lịch là định kỳ, không phải giám sát từng giây hoặc cam kết thời gian hoạt động liên tục.
- Nguồn chỉ đọc: bản sao ERP đã cấu hình, đúng 9 sheet và cấu trúc theo mô tả công cụ save_operations_snapshot. Đọc metadata trước, UNFORMATTED_VALUE, giới hạn tối đa 1000 dòng mỗi sheet, giữ header và vị trí, null toàn bộ cột ngoài danh sách cho phép. Không đọc/lưu thông tin khách hàng; không ghi Google Sheets. Lỗi đọc gọi record_watch_failure nếu có, không báo đã đồng bộ khi thất bại.
- Sau khi lưu snapshot, kiểm tra monitor.status=success và sourceReadAt khớp; get_watch_overview đọc lại và save_watch_ai_brief để lưu báo cáo tiếng Việt dựa trên nguồn thật. Nếu plugin V9 cũ chưa thấy tool mới, dùng save_office_daily_brief với metrics duy nhất {label:"Loại báo cáo",value:"GIAM_SAT_V10"}, date ngày VN, sourceReadAt đúng monitor.sourceReadAt, ranges nguồn, summary và sections. Marker này chỉ ghi báo cáo V10 riêng, không đè báo cáo tài chính. Không bịa số, không dùng nguồn cũ cho lần chạy mới.
- Nếu được duyệt: get_office_queue (chỉ nhận nhiệm vụ có tên "V10 · ..."), claim_office_job, phân tích đủ từng role trong plan dựa trên nguồn mới và lưu bằng complete_office_job với revision, phạm vi, metrics, sections. Chỉ kết quả phân tích, chuyển chờ nghiệm thu. Không gửi email/mua vật tư/đăng nội dung/sửa ERP/chốt phiếu.
- Dự báo vật tư cần tồn V9 đã duyệt và nhu cầu còn lại do chủ xưởng xác nhận trong 48 giờ cùng ĐVT; nếu không thì không có dự báo. Công suất phải là giả định SP/ngày do chủ xưởng nhập, bỏ Chủ nhật; không suy ra số thực tế từ lệnh. Lợi nhuận chỉ khi dữ liệu đầy đủ và khớp; cảnh báo chi phí tạm vượt dự kiến không phải lỗ đã xác nhận. Không cộng chi phí ERP và V9.

## V11 – Nhân sự, chấm công & tiền công theo đơn
- Trang Nhân sự & tiền công: khai báo mã/tên chuyền, mã/tên nhân sự, trạng thái và chuyền hiện tại; cập nhật có phiên bản; hồ sơ ngừng hoạt động không mất lịch sử. Không thu thập giấy tờ hay sinh trắc.
- Chấm công: chọn ngày giờ Việt Nam, nhập ca đã hoàn thành, phút nghỉ; một ca đã duyệt/người/ngày, ca qua đêm về ngày bắt đầu. Không suy diễn vắng mặt khi thiếu phiếu.
- Tiền công: chọn ca đã duyệt và mã đơn thật từ ERP bản sao, công đoạn, phút trực tiếp, số sản phẩm đạt và đơn giá do chủ xưởng xác nhận. SP × đ/SP hoặc làm tròn VND (phút × đ/giờ / 60). Không đo được số lượng theo giờ thì ghi 0, hệ thống không hiện tỷ lệ năng suất khi chưa đủ SL đo. Một phiếu đã duyệt/ca/đơn/công đoạn, không tính chồng hai hình thức. Tổng phút phân bổ không vượt phút ca.
- Nhật ký: phiếu mới là nháp, chủ xưởng xem và duyệt; hủy lưu lý do, không hủy ca khi còn phiếu tiền công đã duyệt. Sổ riêng, không ghi ERP và không tự chuyển tiền. Chưa phải bảng lương pháp lý, chưa gồm làm thêm, phụ cấp, bảo hiểm, thuế, tạm ứng, khấu trừ.
- Báo cáo ngày theo chuyền/công đoạn (lượt SP, không cộng thành thành phẩm), tháng theo nhân sự, lũy kế tiền công theo mã đơn; xuất CSV theo tháng. Không tự cộng vào chi phí V9/ERP để tránh trùng. Số liệu chưa ghi được hiển thị chưa có, không mặc định bằng 0.
- AI Nhân sự là vai trò chuyên môn thứ 17. Công cụ AI chỉ nhận tổng hợp, không nhận tên/mã nhân sự, giờ vào/ra, lương cá nhân hoặc ghi chú. Giao AI phân tích tạo nháp trong hàng đợi hiện hữu V10, chỉ xử lý khi được duyệt. Giám sát V10 đọc tổng hợp V11 mỗi lần đồng bộ; không tự duyệt phiếu, thực hiện quyết định nhân sự hay tính lương khi thiếu chứng từ.
- Phạm vi hiển thị: tối đa 1.000 chuyền/nhân sự/mã đơn báo cáo và 250 phiếu lịch sử cho tháng/ngày đã chọn. ERP phải đọc trong 24 giờ khi duyệt tiền công; chấm công vẫn hoạt động độc lập khi mất ERP.

## V12 · Điều phối chuyền may trên Office

1. Trong Nhân sự & tiền công, tạo chuyền và gắn nhân sự đang làm việc. Ghi nhận ca làm và phiếu công may có số lượng, thời gian thực tế. Chỉ phiếu đã duyệt trong 28 ngày gần nhất được tính năng suất. Tránh ghi trùng thành phẩm qua nhiều công đoạn.
2. Trong Sổ vận hành, ghi sản lượng may thực tế theo mã đơn. V12 lấy số lượng yêu cầu trên lệnh ERP trừ sản lượng may đã duyệt ở V9 và số đã may ngoài V9 mà chủ xưởng xác nhận. Khi nhập bù vào V9, giảm số ngoài sổ tương ứng.
3. Vào Điều phối chuyền may, thiết lập số người, phút may trực tiếp mỗi người mỗi ngày và ngày khả dụng. Từng đơn cần xác nhận số ngoài sổ, ngày sẵn sàng sau cắt, vật tư và số ngày làm việc sau may đến khi giao. Chỉ dùng năng suất bình quân khác sản phẩm khi đã chọn cho phép trên đơn.
4. Xem lịch 10 ngày và bảng dự kiến từng đơn. Phần mềm ưu tiên hạn gần, chọn một chuyền cho mỗi đơn theo ngày giao dự kiến sớm nhất, từ ngày làm việc kế tiếp, nghỉ Chủ nhật. Chưa tự trừ ngày lễ hay ca nghỉ riêng. Giờ công thiếu và số người tương đương chỉ là ước tính với cùng năng suất. Cần đối chiếu chứng từ để xác nhận giao trễ.
5. Duyệt lịch chỉ lưu các đơn đã xếp vào phiên bản nội bộ. Khi có thay đổi, kiểm tra lại trước khi duyệt lịch mới. Dữ liệu ERP quá hai giờ sẽ chặn xếp và duyệt. Lịch không sửa ERP, gửi lệnh cho thợ hoặc tự duyệt phiếu.

## V12.1 · Đọc báo cáo

Điều hành dùng hạn theo ngày Việt Nam của bản vận hành. Các đơn đã qua ngày hẹn tách riêng khỏi đơn còn tối đa ba ngày làm việc (nghỉ Chủ nhật). Chỉ kết luận trễ thực sau khi đối chiếu giao hàng. Bản gốc theo ngày và số liệu tài chính vẫn giữ thời điểm đọc riêng.

## V13 và V14 · Họp theo đơn và bộ nhớ mẫu

Trong Phòng họp AI, chọn mã đơn đang mở hoặc lệnh cần đối chiếu. Nhập mã mẫu nội bộ nếu muốn dùng bộ nhớ. Chọn phòng chủ trì, phối hợp và phản biện, nhập yêu cầu nghiệp vụ, lưu nháp và duyệt. Không nhập thông tin khách hoặc liên hệ. Mỗi cuộc họp được ChatGPT xử lý theo lượt, gồm hỏi, trả lời, phản biện, điều chỉnh và tổng hợp. Chủ xưởng có thể hủy hoặc hỏi thêm rồi duyệt lại. Nghiệm thu chỉ ghi nhận kết luận nội bộ, không tự sửa lịch, chuyển tiền hay gửi cho khách.

Khi nghiệm thu, chọn ghi kinh nghiệm đã kiểm chứng hoặc để trống. Chỉ bài học cùng mã mẫu được chuyển sang cuộc họp mới (tối đa 5 bài gần nhất từ 500 bài đang dùng gần nhất). Có thể tra cứu và ngừng dùng mà vẫn giữ lịch sử. Đơn đã đóng cùng tên sản phẩm và chất liệu được tham khảo riêng, năng suất nếu có lấy từ phiếu may V11 đã duyệt có sản lượng trong 28 ngày. Không dùng dữ liệu lịch sử để suy ra tồn kho hoặc cam kết ngày giao.

Khi ERP quá 2 giờ hoặc đọc lỗi, chờ đồng bộ thành công. Khi căn cứ thay đổi giữa các lượt, AI bắt đầu lại vòng mới. Nếu báo cáo đã trình, yêu cầu phân tích lại. Chọn Làm mới để đọc kết quả từ máy chủ. Tối đa 20 vòng cho một cuộc họp.

## V15–V20 · Điều hành trên Office trực tuyến

Vào **Điều hành xưởng** để kiểm tra thời điểm đọc ERP và các đơn cần đối chiếu. Cập nhật tải lại dữ liệu đã lưu trong Office. Giám sát 24/7 phụ trách đọc bản sao ERP theo giờ. Hạn đã qua vẫn cần kiểm tra giao thực tế.

- **V15** · Mở Nhận đơn & báo giá. Nhập tên sản phẩm khớp ERP, số lượng, ngày sẵn sàng may, hạn giao, số ngày sau may và đủ chín khoản chi phí cả lô. Giá trước VAT làm tròn lên theo chi phí chia cho số lượng và phần doanh thu còn lại sau biên mục tiêu. Mỗi phương án chạy riêng sau lịch hiện có, từ ngày làm việc tiếp theo, loại Chủ nhật. Chỉ dự báo khi có cấu hình và năng suất may đã duyệt đúng sản phẩm trong 28 ngày. Đơn chưa xếp chưa chiếm công suất. Không giữ chỗ, chốt đơn hay gửi báo giá.
- **V16** · Xác nhận số dư đầu ngày và nhập thu chi dự kiến trong 90 ngày. Số dư cần xác nhận lại khi sang ngày mới. Lưu trữ loại khoản khỏi phép tính. Lợi nhuận thực tế chỉ tổng hợp các đơn khớp, loại khoản chênh hai nguồn.
- **V17** · Trong Kinh doanh & CRM, chọn Theo dõi từ CRM hoặc Clay, bổ sung nhu cầu và ngày hẹn rồi lưu. Chỉ bản đã lưu tồn tại trên Office. Không nhập thông tin liên hệ riêng. Chuyển cơ hội sang Thử báo giá nếu cần.
- **V18** · Văn phòng 3D hiển thị nhóm của hồ sơ họp đã duyệt, số lượt và vai trò đến lượt. Chọn Phòng họp 3D và chọn hồ sơ ngay phía trên bàn họp. Nếu chưa có hồ sơ đã duyệt, Office chỉ minh họa chỗ ngồi.
- **V19** · Trợ lý ở cuối trang hỗ trợ hỏi theo mẫu như “DN72”, “đơn sát hạn”, “dòng tiền”. Có thể nhập chữ hoặc bật micro từng câu nếu trình duyệt hỗ trợ. Nhận dạng có thể chạy qua dịch vụ trình duyệt. Chỉ tra cứu, không gửi lệnh.
- **V20** · Bấm Giao AI phân tích trên phương án, cơ hội hoặc dòng tiền. Lượt ChatGPT theo giờ đọc tối đa ba việc V20 sau đồng bộ thành công. Vào Báo cáo AI để xem rồi nghiệm thu hoặc hủy. Khi dữ liệu thay đổi, hủy và yêu cầu lại. Nghiệm thu xác nhận nội dung nội bộ, không thực thi đề xuất.


## Văn phòng 3D và giao việc trong V30

Chọn Văn phòng 3D. Khi vào ca, 17 nhân viên về bàn riêng. Bấm tên phòng để xem cả nhóm. Bấm nhân vật, tên trên bàn hoặc chọn từ danh sách để mở hồ sơ. Xem vị trí đưa anh về góc cận cảnh. Chế độ Danh sách có cùng hồ sơ và nút giao việc.

- **Giao việc ChatGPT** mở biểu mẫu đã chọn nhân viên. Nhập nội dung và xem lại trước khi duyệt. Nhân viên SEO và Truyền thông nhận nhiệm vụ qua hàng đợi Marketing.
- **Tạo cuộc họp** mở biểu mẫu liên phòng ban theo đơn, gồm chủ trì, phối hợp, phản biện và Giám đốc AI tổng hợp. Anh duyệt trước khi ChatGPT thực hiện. Trong Phòng họp 3D, chọn đúng hồ sơ để xem các lượt trao đổi đã lưu và báo cáo. Vào Xem hồ sơ để yêu cầu làm rõ hoặc nghiệm thu. Nội dung chạy theo lượt, không phải hội thoại trực tiếp.
- **Bỏ qua** đưa các nhân vật tới đúng chỗ ngồi. Có thể chọn Tiết kiệm đồ họa. Khi trình duyệt không có WebGL, ứng dụng vẽ cùng mô hình Three.js lên Canvas. Chế độ giảm chuyển động của thiết bị bỏ qua hoạt cảnh di chuyển.
