import type { UserDataType } from "../../../types/express";

export type ActorContext = {
    userId?: any;
    username?: string;
    grantAll: boolean;
    permissions: Set<string>;
};

const toPermissionSet = (permissions?: Set<string> | string[]) => {
    if (permissions instanceof Set) {
        return permissions;
    }

    return new Set(permissions ?? []);
};

export const buildActorContext = (
    userData?: Partial<UserDataType> | null
): ActorContext => ({
    userId: userData?.userId,
    username: userData?.username,
    grantAll: Boolean(userData?.grant_all),
    permissions: toPermissionSet(userData?.permissions),
});

export const normalizeActorContext = (
    actorOrUserId?: unknown
): ActorContext => {
    if (typeof actorOrUserId === "boolean") {
        return {
            grantAll: actorOrUserId,
            permissions: new Set(),
        };
    }

    if (
        actorOrUserId &&
        typeof actorOrUserId === "object" &&
        (
            "grantAll" in actorOrUserId ||
            "grant_all" in actorOrUserId ||
            "permissions" in actorOrUserId ||
            "userId" in actorOrUserId
        )
    ) {
        const actor = actorOrUserId as Partial<ActorContext> & {
            grant_all?: boolean;
        };
        return {
            userId: actor.userId,
            username: actor.username,
            grantAll: Boolean(actor.grantAll ?? actor.grant_all),
            permissions: toPermissionSet(actor.permissions),
        };
    }

    return {
        userId: actorOrUserId,
        grantAll: false,
        permissions: new Set(),
    };
};

export const actorHasPermission = (
    actor: ActorContext,
    permission: string
) => actor.grantAll || actor.permissions.has(permission);

export const actorHasAllPermissions = (
    actor: ActorContext,
    permissions: readonly string[]
) => actor.grantAll || permissions.every((permission) => actor.permissions.has(permission));
