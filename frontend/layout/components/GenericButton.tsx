import { Button } from 'primereact/button';
import { useUserContext } from '../context/usercontext';

type Props = {
    label?: string; // Nội dung button
    onClick?: () => void; // Hành động khi click
    permissions?: string[]; // Optional - Quyền cần có để hiển thị button
    icon?: string; // Optional - Icon hiển thị kèm
    iconPos?: 'left' | 'right' | 'top' | 'bottom'; // Optional - Vị trí của icon
    className?: string; // Optional - Lớp CSS tùy chỉnh
    disabled?: boolean; // Optional - Trạng thái vô hiệu hóa
    rounded?: boolean; // Optional - Có bo tròn button hay không
    outlined?: boolean; // Optional - Có chỉ viền hay không
    text?: boolean; // Optional - Chỉ hiển thị text, không nền hoặc viền
    style?: React.CSSProperties; // Optional - CSS tùy chỉnh
    type?: 'button' | 'submit' | 'reset'; // Loại button
    severity?: 'secondary' | 'success' | 'info' | 'warning' | 'danger' | 'help' | undefined;// Severity type
    children?: React.ReactNode; // Nội dung bên trong button
    loading?: boolean; // Optional - Trạng thái đang tải
    tooltip?: string;
    tooltipOptions?: { position?: 'top' | 'bottom' | 'left' | 'right' | 'mouse' };
    ariaLabel?: string; // Optional - explicit accessible name (for icon-only buttons)
};

const GenericButton = ({
    label,
    onClick,
    permissions = [],
    icon,
    iconPos = 'left', // Default to left
    className = '',
    disabled = false,
    rounded = false,
    outlined = false,
    text = false,
    style,
    type = 'button', // Mặc định là button
    severity,
    children,
    loading = false,
    tooltip,
    tooltipOptions,
    ariaLabel,
}: Props) => {
    const { user } = useUserContext();

    // Kiểm tra quyền
    const hasPermission =
        !permissions.length || (user && (user.grant_all || permissions.every((permission) => user.permissions.includes(permission))));

    if (!hasPermission) {
        return null;
    }

    // Xây dựng lớp CSS động
    const buttonClassName = [
        className,
        style,
        rounded ? 'p-button-rounded' : '',
        outlined ? 'p-button-outlined' : '',
        text ? 'p-button-text' : '',
    ]
        .filter(Boolean) // Loại bỏ các giá trị rỗng
        .join(' ');

    return (
        <Button
            label={label}
            icon={icon}
            iconPos={iconPos}
            className={buttonClassName}
            onClick={onClick}
            disabled={disabled}
            style={style} // Áp dụng CSS tùy chỉnh
            type={type} // Loại button
            severity={severity}
            loading={loading}
            tooltip={tooltip}
            tooltipOptions={tooltipOptions}
            aria-label={ariaLabel || tooltip || (typeof label === 'string' ? label : undefined)}
        >
            {children}
        </Button>
    );
};

export default GenericButton;