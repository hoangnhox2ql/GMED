# Nguyên Tắc SOLID trong Lập Trình

## Tổng Quan

SOLID là tập hợp 5 nguyên tắc thiết kế phần mềm được đặt ra bởi Robert C. Martin (Uncle Bob) nhằm tạo ra code dễ hiểu, dễ bảo trì và mở rộng. Các nguyên tắc này áp dụng cho lập trình hướng đối tượng (OOP) và giúp tạo ra kiến trúc phần mềm linh hoạt và bền vững.

## 1. S - Single Responsibility Principle (SRP)

### Nguyên tắc trách nhiệm duy nhất

**Định nghĩa:** Một class chỉ nên có một lý do để thay đổi.

**Ý nghĩa:** Mỗi class chỉ nên có một trách nhiệm duy nhất và chỉ nên thay đổi khi có yêu cầu thay đổi về trách nhiệm đó.

### Ví dụ vi phạm

```typescript
// ❌ Vi phạm SRP - Class có nhiều trách nhiệm
class User {
  constructor(public name: string, public email: string) {}
  
  // Trách nhiệm 1: Quản lý thông tin user
  getName() { return this.name; }
  getEmail() { return this.email; }
  
  // Trách nhiệm 2: Gửi email (không thuộc về User)
  sendEmail(subject: string, body: string) {
    // Logic gửi email
  }
  
  // Trách nhiệm 3: Lưu vào database (không thuộc về User)
  save() {
    // Logic lưu database
  }
}
```

### Ví dụ tuân thủ

```typescript
// ✅ Tuân thủ SRP - Tách riêng các trách nhiệm
class User {
  constructor(public name: string, public email: string) {}
  
  getName() { return this.name; }
  getEmail() { return this.email; }
}

class EmailService {
  sendEmail(user: User, subject: string, body: string) {
    // Logic gửi email
  }
}

class UserRepository {
  save(user: User) {
    // Logic lưu database
  }
}
```

## 2. O - Open/Closed Principle (OCP)

### Nguyên tắc mở/đóng

**Định nghĩa:** Software entities (classes, modules, functions) nên mở cho việc mở rộng nhưng đóng cho việc sửa đổi.

**Ý nghĩa:** Có thể thêm tính năng mới mà không cần sửa đổi code hiện có.

### Ví dụ vi phạm

```typescript
// ❌ Vi phạm OCP - Phải sửa đổi class khi thêm loại hình mới
class AreaCalculator {
  calculateArea(shape: any) {
    if (shape.type === 'rectangle') {
      return shape.width * shape.height;
    } else if (shape.type === 'circle') {
      return Math.PI * shape.radius * shape.radius;
    }
    // Phải thêm else if cho mỗi hình mới
  }
}
```

### Ví dụ tuân thủ

```typescript
// ✅ Tuân thủ OCP - Sử dụng interface và polymorphism
interface Shape {
  calculateArea(): number;
}

class Rectangle implements Shape {
  constructor(private width: number, private height: number) {}
  
  calculateArea(): number {
    return this.width * this.height;
  }
}

class Circle implements Shape {
  constructor(private radius: number) {}
  
  calculateArea(): number {
    return Math.PI * this.radius * this.radius;
  }
}

class AreaCalculator {
  calculateArea(shape: Shape): number {
    return shape.calculateArea(); // Không cần sửa đổi khi thêm hình mới
  }
}
```

## 3. L - Liskov Substitution Principle (LSP)

### Nguyên tắc thay thế Liskov

**Định nghĩa:** Objects của superclass nên có thể được thay thế bằng objects của subclass mà không làm thay đổi tính đúng đắn của chương trình.

**Ý nghĩa:** Subclass phải có thể thay thế superclass mà không gây ra lỗi hoặc thay đổi hành vi không mong muốn.

### Ví dụ vi phạm

```typescript
// ❌ Vi phạm LSP - Square không thể thay thế Rectangle
class Rectangle {
  constructor(protected width: number, protected height: number) {}
  
  setWidth(width: number) { this.width = width; }
  setHeight(height: number) { this.height = height; }
  getArea() { return this.width * this.height; }
}

class Square extends Rectangle {
  constructor(side: number) {
    super(side, side);
  }
  
  setWidth(width: number) {
    this.width = width;
    this.height = width; // Vi phạm LSP - thay đổi hành vi
  }
  
  setHeight(height: number) {
    this.height = height;
    this.width = height; // Vi phạm LSP - thay đổi hành vi
  }
}
```

### Ví dụ tuân thủ

```typescript
// ✅ Tuân thủ LSP - Sử dụng interface chung
interface Shape {
  getArea(): number;
}

class Rectangle implements Shape {
  constructor(private width: number, private height: number) {}
  
  getArea(): number {
    return this.width * this.height;
  }
}

class Square implements Shape {
  constructor(private side: number) {}
  
  getArea(): number {
    return this.side * this.side;
  }
}
```

## 4. I - Interface Segregation Principle (ISP)

### Nguyên tắc phân tách interface

**Định nghĩa:** Clients không nên bị buộc phải phụ thuộc vào interfaces mà họ không sử dụng.

**Ý nghĩa:** Tạo các interface nhỏ, chuyên biệt thay vì một interface lớn chứa nhiều method.

### Ví dụ vi phạm

```typescript
// ❌ Vi phạm ISP - Interface quá lớn, client bị buộc implement methods không cần
interface Worker {
  work(): void;
  eat(): void;
  sleep(): void;
  code(): void;
  design(): void;
  test(): void;
}

class Developer implements Worker {
  work() { /* work logic */ }
  eat() { /* eat logic */ }
  sleep() { /* sleep logic */ }
  code() { /* code logic */ }
  design() { /* Không cần thiết cho Developer */ }
  test() { /* Không cần thiết cho Developer */ }
}
```

### Ví dụ tuân thủ

```typescript
// ✅ Tuân thủ ISP - Tách interface thành các phần nhỏ
interface Workable {
  work(): void;
}

interface Eatable {
  eat(): void;
}

interface Sleepable {
  sleep(): void;
}

interface Codable {
  code(): void;
}

interface Designable {
  design(): void;
}

interface Testable {
  test(): void;
}

class Developer implements Workable, Eatable, Sleepable, Codable {
  work() { /* work logic */ }
  eat() { /* eat logic */ }
  sleep() { /* sleep logic */ }
  code() { /* code logic */ }
}
```

## 5. D - Dependency Inversion Principle (DIP)

### Nguyên tắc đảo ngược phụ thuộc

**Định nghĩa:** High-level modules không nên phụ thuộc vào low-level modules. Cả hai nên phụ thuộc vào abstractions.

**Ý nghĩa:** Sử dụng dependency injection và interface để giảm coupling giữa các module.

### Ví dụ vi phạm

```typescript
// ❌ Vi phạm DIP - High-level module phụ thuộc trực tiếp vào low-level module
class EmailService {
  sendEmail(message: string) {
    // Logic gửi email
  }
}

class NotificationService {
  private emailService = new EmailService(); // Phụ thuộc trực tiếp
  
  sendNotification(message: string) {
    this.emailService.sendEmail(message);
  }
}
```

### Ví dụ tuân thủ

```typescript
// ✅ Tuân thủ DIP - Sử dụng dependency injection
interface MessageService {
  send(message: string): void;
}

class EmailService implements MessageService {
  send(message: string) {
    // Logic gửi email
  }
}

class SMSService implements MessageService {
  send(message: string) {
    // Logic gửi SMS
  }
}

class NotificationService {
  constructor(private messageService: MessageService) {} // Dependency injection
  
  sendNotification(message: string) {
    this.messageService.send(message);
  }
}

// Sử dụng
const emailService = new EmailService();
const notificationService = new NotificationService(emailService);
```

## Lợi Ích của SOLID

1. **Maintainability (Dễ bảo trì):** Code dễ hiểu và sửa đổi
2. **Testability (Dễ test):** Các component độc lập, dễ viết unit test
3. **Flexibility (Linh hoạt):** Dễ thay đổi và mở rộng
4. **Reusability (Tái sử dụng):** Code có thể tái sử dụng ở nhiều nơi
5. **Scalability (Khả năng mở rộng):** Dễ thêm tính năng mới

## Khi Nào Áp Dụng SOLID

- **Dự án lớn:** Cần kiến trúc rõ ràng và dễ bảo trì
- **Team development:** Nhiều người cùng làm việc
- **Long-term projects:** Dự án cần phát triển lâu dài
- **Complex business logic:** Logic nghiệp vụ phức tạp

## Lưu Ý

- SOLID không phải là quy tắc cứng nhắc, cần áp dụng linh hoạt
- Đôi khi việc tuân thủ SOLID có thể làm code phức tạp hơn
- Cần cân bằng giữa SOLID và YAGNI (You Aren't Gonna Need It)
- Áp dụng từ từ, refactor code theo thời gian

## Kết Luận

SOLID principles giúp tạo ra code chất lượng cao, dễ bảo trì và mở rộng. Việc áp dụng đúng cách sẽ giúp team phát triển phần mềm hiệu quả hơn và giảm thiểu bugs trong tương lai.
