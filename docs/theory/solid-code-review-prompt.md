# Prompt Kiểm Tra Code Theo Nguyên Tắc SOLID

## Prompt Chính

```
Bạn là một senior developer với kinh nghiệm 10+ năm. Hãy phân tích code sau đây theo 5 nguyên tắc SOLID và đưa ra đánh giá chi tiết:

**Code cần kiểm tra:**
[Paste code của bạn vào đây]

**Yêu cầu phân tích:**

1. **Single Responsibility Principle (SRP):**
   - Mỗi class/function có bao nhiêu trách nhiệm?
   - Có class/function nào đang làm quá nhiều việc không?
   - Đề xuất cách tách nhỏ nếu cần

2. **Open/Closed Principle (OCP):**
   - Code có dễ mở rộng mà không cần sửa đổi không?
   - Có sử dụng interface/abstract class không?
   - Đề xuất cách refactor để tuân thủ OCP

3. **Liskov Substitution Principle (LSP):**
   - Các subclass có thể thay thế superclass không?
   - Có vi phạm contract của parent class không?
   - Đề xuất cách sửa nếu có vi phạm

4. **Interface Segregation Principle (ISP):**
   - Interface có quá lớn không?
   - Client có bị buộc implement methods không cần thiết không?
   - Đề xuất cách tách interface

5. **Dependency Inversion Principle (DIP):**
   - Có phụ thuộc trực tiếp vào concrete class không?
   - Có sử dụng dependency injection không?
   - Đề xuất cách áp dụng DIP

**Format trả lời:**
- Điểm số từ 1-10 cho mỗi nguyên tắc
- Danh sách vi phạm cụ thể với line numbers
- Code examples cho cách sửa
- Đánh giá tổng thể và khuyến nghị

Hãy đưa ra feedback chi tiết và constructive để giúp cải thiện code quality.
```

## Prompt Ngắn Gọn (Cho Code Review Nhanh)

```
Kiểm tra code này theo SOLID principles:

[Paste code]

Đưa ra:
- Vi phạm nào cần sửa ngay (Critical)
- Vi phạm nào nên sửa (Important) 
- Đề xuất cải thiện (Nice to have)
- Code examples cho các sửa đổi chính
```

## Prompt Cho Từng Nguyên Tắc Cụ Thể

### Kiểm Tra SRP

```
Phân tích code này theo Single Responsibility Principle:

[Paste code]

- Liệt kê tất cả responsibilities trong mỗi class/function
- Xác định class/function nào vi phạm SRP
- Đề xuất cách tách responsibilities
- Đưa ra code refactored
```

### Kiểm Tra OCP

```
Phân tích code này theo Open/Closed Principle:

[Paste code]

- Code có dễ mở rộng không?
- Có cần sửa đổi code hiện tại khi thêm tính năng mới không?
- Đề xuất sử dụng interface/abstract class
- Đưa ra ví dụ mở rộng tính năng
```

### Kiểm Tra LSP

```
Phân tích code này theo Liskov Substitution Principle:

[Paste code]

- Các subclass có thể thay thế superclass không?
- Có thay đổi behavior không mong muốn không?
- Đề xuất cách sửa để tuân thủ LSP
```

### Kiểm Tra ISP

```
Phân tích code này theo Interface Segregation Principle:

[Paste code]

- Interface có quá lớn không?
- Client có implement methods không cần thiết không?
- Đề xuất cách tách interface nhỏ hơn
```

### Kiểm Tra DIP

```
Phân tích code này theo Dependency Inversion Principle:

[Paste code]

- Có phụ thuộc trực tiếp vào concrete class không?
- Đề xuất sử dụng dependency injection
- Đưa ra cách refactor để tuân thủ DIP
```

## Prompt Cho Code Review Toàn Diện

```
Làm code review toàn diện cho code này, tập trung vào SOLID principles:

[Paste code]

**Phân tích chi tiết:**

1. **Code Quality:**
   - SOLID compliance (1-10 điểm mỗi nguyên tắc)
   - Code readability
   - Naming conventions
   - Error handling

2. **Architecture:**
   - Separation of concerns
   - Coupling và cohesion
   - Design patterns sử dụng

3. **Maintainability:**
   - Dễ test không?
   - Dễ mở rộng không?
   - Dễ debug không?

4. **Performance:**
   - Có vấn đề performance không?
   - Memory leaks?
   - Inefficient algorithms?

**Đề xuất cải thiện:**
- Priority 1: Sửa ngay (bugs, security issues)
- Priority 2: Refactor (SOLID violations, performance)
- Priority 3: Enhancement (code quality, documentation)

**Action items:**
- [ ] Task 1: Mô tả cụ thể
- [ ] Task 2: Mô tả cụ thể
- [ ] Task 3: Mô tả cụ thể
```

## Cách Sử Dụng

1. **Copy prompt phù hợp** với mục đích của bạn
2. **Paste code** cần kiểm tra vào chỗ `[Paste code]`
3. **Gửi cho AI** (ChatGPT, Claude, etc.)
4. **Review kết quả** và áp dụng suggestions
5. **Iterate** nếu cần kiểm tra lại

## Tips Sử Dụng Hiệu Quả

- **Chia nhỏ code:** Nếu code quá dài, chia thành từng phần nhỏ
- **Context rõ ràng:** Thêm thông tin về mục đích của code
- **Specific questions:** Hỏi cụ thể về vấn đề bạn quan tâm
- **Follow up:** Hỏi thêm chi tiết nếu cần
- **Apply gradually:** Áp dụng suggestions từ từ, không sửa tất cả cùng lúc

## Lưu Ý

- AI có thể đưa ra suggestions không phù hợp với context
- Luôn review và test code sau khi refactor
- SOLID không phải lúc nào cũng cần thiết cho mọi trường hợp
- Ưu tiên code working trước, sau đó mới optimize
