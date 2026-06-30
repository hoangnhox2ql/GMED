export enum DeviceStatus {
    ACTIVE = 1,
    INACTIVE = 2,
    NOT_CHECKED = 3,
    CHECKING = 4,
}

export enum DeviceProtocol {
    TCP_CLIENT = 'tcp_client',
    TCP_SERVER = 'tcp_server',
    SERIAL = 'serial',
}

export enum DeviceType {
    LABO = 'Labo',
    POCT = 'Poct',
    OTHER = 'Other',
}
