# Hướng Dẫn Viết Unit Test

## Tổng Quan

Tài liệu này cung cấp hướng dẫn chi tiết về cách viết unit test cho các module khác nhau trong hệ thống, sử dụng Jest làm framework testing.

## 1. Testing Service Layer

### Ví dụ: UserService

```typescript
// userService.ts
export class UserService {
  constructor(private userRepository: UserRepository) {}

  async getUserById(id: number): Promise<User> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    return user;
  }

  async createUser(userData: CreateUserDto): Promise<User> {
    const existingUser = await this.userRepository.findByEmail(userData.email);
    if (existingUser) {
      throw new Error('Email already exists');
    }
    return this.userRepository.create(userData);
  }
}

// userService.test.ts
describe('UserService', () => {
  let userService: UserService;
  let mockUserRepository: jest.Mocked<UserRepository>;

  beforeEach(() => {
    mockUserRepository = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn()
    } as any;

    userService = new UserService(mockUserRepository);
  });

  describe('getUserById', () => {
    it('should return user when found', async () => {
      const mockUser = { id: 1, name: 'Test User' };
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const result = await userService.getUserById(1);
      expect(result).toEqual(mockUser);
      expect(mockUserRepository.findById).toHaveBeenCalledWith(1);
    });

    it('should throw error when user not found', async () => {
      mockUserRepository.findById.mockResolvedValue(null);

      await expect(userService.getUserById(1)).rejects.toThrow('User not found');
    });
  });
});
```

## 2. Testing Controller Layer

### Ví dụ: AuthController

```typescript
// authController.ts
export class AuthController {
  constructor(private authService: AuthService) {}

  async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;
      const result = await this.authService.login(email, password);
      res.json(result);
    } catch (error) {
      res.status(401).json({ message: error.message });
    }
  }
}

// authController.test.ts
describe('AuthController', () => {
  let authController: AuthController;
  let mockAuthService: jest.Mocked<AuthService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    mockAuthService = {
      login: jest.fn()
    } as any;

    mockRequest = {
      body: {
        email: 'test@example.com',
        password: 'password123'
      }
    };

    mockResponse = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis()
    };

    authController = new AuthController(mockAuthService);
  });

  describe('login', () => {
    it('should return token on successful login', async () => {
      const mockToken = { token: 'jwt-token' };
      mockAuthService.login.mockResolvedValue(mockToken);

      await authController.login(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockAuthService.login).toHaveBeenCalledWith(
        'test@example.com',
        'password123'
      );
      expect(mockResponse.json).toHaveBeenCalledWith(mockToken);
    });

    it('should handle login failure', async () => {
      mockAuthService.login.mockRejectedValue(new Error('Invalid credentials'));

      await authController.login(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Invalid credentials'
      });
    });
  });
});
```

## 3. Testing Repository Layer

### Ví dụ: UserRepository

```typescript
// userRepository.ts
export class UserRepository {
  constructor(private db: Database) {}

  async findById(id: number): Promise<User | null> {
    return this.db.query('SELECT * FROM users WHERE id = ?', [id]);
  }

  async create(userData: CreateUserDto): Promise<User> {
    const result = await this.db.query(
      'INSERT INTO users (name, email) VALUES (?, ?)',
      [userData.name, userData.email]
    );
    return this.findById(result.insertId);
  }
}

// userRepository.test.ts
describe('UserRepository', () => {
  let userRepository: UserRepository;
  let mockDb: jest.Mocked<Database>;

  beforeEach(() => {
    mockDb = {
      query: jest.fn()
    } as any;

    userRepository = new UserRepository(mockDb);
  });

  describe('findById', () => {
    it('should return user when found', async () => {
      const mockUser = { id: 1, name: 'Test User' };
      mockDb.query.mockResolvedValue(mockUser);

      const result = await userRepository.findById(1);
      expect(result).toEqual(mockUser);
      expect(mockDb.query).toHaveBeenCalledWith(
        'SELECT * FROM users WHERE id = ?',
        [1]
      );
    });

    it('should return null when user not found', async () => {
      mockDb.query.mockResolvedValue(null);

      const result = await userRepository.findById(1);
      expect(result).toBeNull();
    });
  });
});
```

## 4. Testing Middleware

### Ví dụ: AuthMiddleware

```typescript
// authMiddleware.ts
export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      throw new Error('No token provided');
    }

    const decoded = await verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Unauthorized' });
  }
};

// authMiddleware.test.ts
describe('AuthMiddleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: NextFunction;

  beforeEach(() => {
    mockRequest = {
      headers: {
        authorization: 'Bearer valid-token'
      }
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
    nextFunction = jest.fn();
  });

  it('should call next() when token is valid', async () => {
    jest.spyOn(jwt, 'verify').mockImplementation(() => ({ id: 1 }));

    await authMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      nextFunction
    );

    expect(nextFunction).toHaveBeenCalled();
    expect(mockRequest.user).toBeDefined();
  });

  it('should return 401 when no token provided', async () => {
    mockRequest.headers = {};

    await authMiddleware(
      mockRequest as Request,
      mockResponse as Response,
      nextFunction
    );

    expect(mockResponse.status).toHaveBeenCalledWith(401);
    expect(mockResponse.json).toHaveBeenCalledWith({
      message: 'Unauthorized'
    });
  });
});
```

## 5. Testing Utility Functions

### Ví dụ: Validation Utils

```typescript
// validationUtils.ts
export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePassword = (password: string): boolean => {
  return password.length >= 8 && 
         /[A-Z]/.test(password) && 
         /[a-z]/.test(password) && 
         /[0-9]/.test(password);
};

// validationUtils.test.ts
describe('Validation Utils', () => {
  describe('validateEmail', () => {
    it('should return true for valid email', () => {
      expect(validateEmail('test@example.com')).toBe(true);
    });

    it('should return false for invalid email', () => {
      expect(validateEmail('invalid-email')).toBe(false);
      expect(validateEmail('test@')).toBe(false);
      expect(validateEmail('@example.com')).toBe(false);
    });
  });

  describe('validatePassword', () => {
    it('should return true for valid password', () => {
      expect(validatePassword('Password123')).toBe(true);
    });

    it('should return false for invalid password', () => {
      expect(validatePassword('short')).toBe(false);
      expect(validatePassword('no-numbers')).toBe(false);
      expect(validatePassword('no-uppercase123')).toBe(false);
      expect(validatePassword('NO-LOWERCASE123')).toBe(false);
    });
  });
});
```

## 6. Testing Custom Hooks (React)

### Ví dụ: useAuth Hook

```typescript
// useAuth.ts
export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const user = await authService.getCurrentUser();
        setUser(user);
      } catch (error) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  return { user, loading };
};

// useAuth.test.ts
describe('useAuth', () => {
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    mockAuthService = {
      getCurrentUser: jest.fn()
    } as any;
  });

  it('should return user when authenticated', async () => {
    const mockUser = { id: 1, name: 'Test User' };
    mockAuthService.getCurrentUser.mockResolvedValue(mockUser);

    const { result } = renderHook(() => useAuth());

    expect(result.current.loading).toBe(true);
    expect(result.current.user).toBeNull();

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.user).toEqual(mockUser);
    });
  });

  it('should return null when not authenticated', async () => {
    mockAuthService.getCurrentUser.mockRejectedValue(new Error('Not authenticated'));

    const { result } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.user).toBeNull();
    });
  });
});
```

## Best Practices

1. **Test Structure**
   - Sử dụng `describe` để nhóm các test case liên quan
   - Đặt tên test case rõ ràng, mô tả behavior
   - Sử dụng `beforeEach` và `afterEach` để setup và cleanup

2. **Mocking**
   - Mock các dependencies bên ngoài
   - Sử dụng `jest.fn()` cho functions
   - Sử dụng `jest.spyOn()` để spy trên methods

3. **Assertions**
   - Sử dụng các matchers phù hợp
   - Test cả happy path và error cases
   - Verify các side effects

4. **Async Testing**
   - Sử dụng `async/await` với Jest
   - Test các promises và callbacks
   - Xử lý timeouts và errors

5. **Code Coverage**
   - Đảm bảo test coverage đầy đủ
   - Focus vào business logic
   - Test các edge cases

## Tips

1. **Keep Tests Simple**
   - Mỗi test case nên test một behavior
   - Tránh test quá nhiều assertions
   - Sử dụng helper functions khi cần

2. **Maintainability**
   - Tổ chức test files theo cấu trúc source code
   - Sử dụng constants cho test data
   - Tái sử dụng setup code

3. **Performance**
   - Tránh test quá nhiều implementation details
   - Sử dụng `jest.mock()` hiệu quả
   - Tối ưu test setup

4. **Debugging**
   - Sử dụng `console.log` trong tests
   - Xem test coverage report
   - Sử dụng debugger khi cần
