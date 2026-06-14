# Prompt tạo WebApp Macro Tracking
Bạn là senior full-stack developer. Hãy tạo một webapp tracking calories và macros hằng ngày bằng giao diện hiện đại, dễ dùng, responsive.

Tech stack đề xuất:

* Frontend: React + TypeScript + Vite
* Styling: TailwindCSS
* State: localStorage trước, thiết kế code dễ nâng cấp sang backend/database sau
* Không cần backend thật ở bản MVP, nhưng hãy tách logic rõ ràng thành services/hooks/components

Ngôn ngữ giao diện: Tiếng Việt.

# 1. Đăng nhập

Tạo màn hình đăng nhập gồm:

* Tài khoản: cho phép nhập email hoặc tên tài khoản
* Mật khẩu: đúng 6 chữ số
* Lần đầu đăng nhập: lưu tài khoản và mật khẩu vào localStorage
* Các lần sau: chỉ cho đăng nhập nếu đúng tài khoản và mật khẩu đã lưu
* Nếu sai mật khẩu: hiển thị lỗi “Sai mật khẩu” và không cho đăng nhập
* Có trạng thái “ghi nhớ đăng nhập” bằng localStorage/session đơn giản
* Có nút đăng xuất ở app chính

Validation:

* Tài khoản bắt buộc nhập
* Mật khẩu bắt buộc nhập
* Mật khẩu phải là 6 chữ số

# 2. Layout chính

Sau khi đăng nhập, hiển thị app layout gồm:

* Sidebar bên trái
* Main content bên phải
* Header có tên app, tên user, nút logout

Sidebar gồm các trang:

1. Dashboard
2. Mục tiêu tập luyện
3. Macro keep track
4. Thêm món ăn

# 3. Dashboard

Dashboard gồm các card/bảng:

## 3.1 Hồ sơ người dùng

Hiển thị:

* Tên
* Cân nặng hiện tại
* Chiều cao hiện tại
* Lượng mỡ cơ thể hiện tại
* Thời gian bản ghi được cập nhật lần cuối

Cho phép sửa các thông tin này bằng modal hoặc form inline:

* Tên
* Cân nặng, đơn vị kg
* Chiều cao, đơn vị cm
* Lượng mỡ, đơn vị %

Khi lưu, cập nhật updatedAt.

## 3.2 Tổng calo ngày D-1

Hiển thị tổng calories đã ăn của ngày hôm qua.

## 3.3 Chi tiết macro ngày D-1

Hiển thị:

* Carb
* Fat
* Protein
* Fiber

## 3.4 Danh sách món đã ăn ngày D-1

Hiển thị table:

* Tên món
* Lượng ăn
* Bữa ăn
* Calories
* Carb
* Fat
* Protein
* Fiber

# 4. Trang “Mục tiêu tập luyện”

Tạo form bắt buộc nhập các trường:

* Giới tính: select, chỉ có “Nam” hoặc “Nữ”
* Độ tuổi: select hoặc number input, giá trị từ 10 đến 80
* Cân nặng hiện tại, kg
* Chiều cao hiện tại, cm
* Tỷ lệ mỡ cơ thể hiện tại, %
* Mục tiêu cân nặng, kg
* Mục tiêu lượng mỡ cơ thể, %
* Thời gian thực hiện mục tiêu, tuần
* Tần suất/cường độ tập luyện, số lần/tuần

Tất cả trường đều required.

Có button: “Tính Calories & Macros”.

## Công thức tính

Input variables:

* A: tuổi
* G: giới tính
* H: chiều cao hiện tại, cm
* W_curr: cân nặng hiện tại, kg
* W_target: cân nặng mục tiêu, kg
* BF_curr: tỷ lệ mỡ hiện tại, %
* BF_target: tỷ lệ mỡ mục tiêu, %
* T: thời gian thực hiện mục tiêu, tuần
* R_freq: tần suất tập luyện, lần/tuần

### Bước 1: Lean Body Mass

LBM = W_curr × (1 - BF_curr / 100)

### Bước 2: BMR theo Katch-McArdle

BMR = 370 + 21.6 × LBM

### Bước 3: TDEE / Calories Out

Chọn hệ số vận động R theo R_freq:

* Nếu R_freq = 0: R = 1.2
* Nếu R_freq từ 1 đến 3: R = 1.375
* Nếu R_freq từ 4 đến 5: R = 1.55
* Nếu R_freq từ 6 đến 7: R = 1.725
* Nếu lớn hơn 7: R = 1.725

TDEE = BMR × R

### Bước 4: Biến động năng lượng tích lũy

Fat_curr = W_curr × BF_curr / 100

Fat_target = W_target × BF_target / 100

Delta_fat = Fat_curr - Fat_target

Target_LBM = W_target - Fat_target

Delta_lean = Target_LBM - LBM

Delta_E_Total = Delta_fat × 7700 - Delta_lean × 6000

### Bước 5: Calories In

Days = T × 7

Delta_E_Daily = Delta_E_Total / Days

Calories_In = TDEE - Delta_E_Daily

Nếu Calories_In < BMR, hiển thị cảnh báo:
“Mức calories in thấp hơn BMR. Bạn nên kéo dài thời gian mục tiêu để an toàn hơn cho hệ chuyển hóa.”

## Macro allocation

Protein:

* Dùng hệ số Kp theo R_freq:

  * R_freq 0–3: Kp = 2.0
  * R_freq 4–5: Kp = 2.2
  * R_freq 6 trở lên: Kp = 2.5

Protein_g = LBM × Kp

Protein_kcal = Protein_g × 4

Fat:
Fat_kcal = Calories_In × 0.25

Fat_g = Fat_kcal / 9

Carb:
Carb_kcal = Calories_In - (Protein_kcal + Fat_kcal)

Carb_g = Carb_kcal / 4

Fiber:
Fiber_g = Calories_In / 1000 × 14

## Kết quả hiển thị

Sau khi tính, hiển thị dashboard kết quả:

* LBM
* BMR
* TDEE / Calories Out
* Calories In mục tiêu
* Protein g/ngày
* Carb g/ngày
* Fat g/ngày
* Fiber g/ngày
* Cảnh báo nếu có

Có nút “Lưu mục tiêu” để lưu kết quả vào localStorage.

# 5. Trang “Macro keep track”

Mục tiêu: ghi nhận món đã ăn trong ngày.

Hiển thị:

* Date picker, mặc định là hôm nay
* Danh sách món ăn đã được thêm từ trang “Thêm món ăn”
* Khi click/chọn một món, hiện form nhập:

  * Lượng ăn
  * Đơn vị: g hoặc kg
  * Bữa ăn trong ngày: Sáng / Trưa / Tối / Phụ
* Button “Thêm vào nhật ký”

Mỗi món ăn có macro chuẩn theo 100g:

* caloriesPer100g
* carbPer100g
* fatPer100g
* proteinPer100g
* fiberPer100g

Khi nhập lượng:

* Nếu đơn vị là g: multiplier = amount / 100
* Nếu đơn vị là kg: multiplier = amount × 1000 / 100

Tính:

* calories = caloriesPer100g × multiplier
* carb = carbPer100g × multiplier
* fat = fatPer100g × multiplier
* protein = proteinPer100g × multiplier
* fiber = fiberPer100g × multiplier

Hiển thị dashboard tổng ngày đang chọn:

* Tổng calories
* Tổng carb
* Tổng fat
* Tổng protein
* Tổng fiber

Hiển thị table nhật ký món ăn:

* Tên món
* Lượng
* Đơn vị
* Bữa ăn
* Calories
* Carb
* Fat
* Protein
* Fiber
* Nút xoá entry

Dữ liệu lưu theo ngày trong localStorage.

# 6. Trang “Thêm món ăn”

Tạo form thêm món ăn tùy biến:

* Tên món ăn
* Calories trên 100g
* Carb trên 100g
* Fat trên 100g
* Protein trên 100g
* Fiber trên 100g

Tất cả field bắt buộc nhập.

Có button “Thêm món”.

Sau khi thêm:

* Lưu vào localStorage
* Hiển thị danh sách món ăn đã thêm
* Cho phép sửa món
* Cho phép xoá món
* Có một số món mẫu ban đầu nếu localStorage chưa có dữ liệu, ví dụ:

  * Cơm trắng
  * Ức gà
  * Trứng gà
  * Khoai lang
  * Chuối
  * Sữa chua Hy Lạp

# 7. Yêu cầu UI/UX

* Giao diện sạch, dễ hiểu, dùng card/table rõ ràng
* Sidebar cố định bên trái trên desktop
* Mobile responsive: sidebar có thể thu gọn thành menu
* Dùng format số gọn gàng, làm tròn 1 chữ số thập phân
* Có toast hoặc alert khi lưu thành công
* Có empty state nếu chưa có món ăn/nhật ký
* Có confirm trước khi xoá món hoặc xoá nhật ký
* Validate input rõ ràng, hiển thị lỗi dưới field

# 8. Yêu cầu code

Hãy tạo đầy đủ project có thể chạy được.

Cấu trúc gợi ý:

* src/App.tsx
* src/main.tsx
* src/types.ts
* src/utils/calculations.ts
* src/utils/storage.ts
* src/components/Layout.tsx
* src/components/Sidebar.tsx
* src/pages/LoginPage.tsx
* src/pages/DashboardPage.tsx
* src/pages/FitnessGoalPage.tsx
* src/pages/MacroTrackerPage.tsx
* src/pages/FoodManagerPage.tsx

Tách toàn bộ công thức tính vào `utils/calculations.ts`.

Tạo types rõ ràng:

* UserProfile
* AuthUser
* FitnessGoalInput
* FitnessGoalResult
* FoodItem
* FoodLogEntry
* DailyNutritionSummary

Sử dụng localStorage keys rõ ràng:

* macro_app_auth
* macro_app_profile
* macro_app_food_items
* macro_app_food_logs
* macro_app_fitness_goal

# 9. Acceptance criteria

Webapp cần chạy được bằng:
npm install
npm run dev

App phải đáp ứng:

* Đăng nhập đúng logic mật khẩu 6 số
* Lưu và đọc dữ liệu từ localStorage
* Tính calories/macros đúng công thức
* Thêm/sửa/xoá món ăn
* Ghi nhật ký món ăn theo ngày
* Dashboard hiển thị được dữ liệu ngày D-1
* UI responsive và dễ dùng

Hãy implement code hoàn chỉnh, không chỉ mô tả.

