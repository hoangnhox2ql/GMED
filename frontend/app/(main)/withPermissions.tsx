import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUserContext } from '@/layout/context/usercontext';

/**
 * Route-level permission gate. Reads the canonical `user` from the UserContext
 * (the same source RBAC() and configUtils now use). This is a **UX gate only** —
 * it hides routes a user shouldn't see; it is not a security boundary. The
 * backend independently authorizes every request, so a user who tampers with
 * client state can change what the UI renders but not what the API permits.
 */
export const withPermissions = (WrappedComponent: any, requiredPermissions: string[]) => {
    return (props: any) => {
        const { user, isLoading } = useUserContext();
        const router = useRouter();

        useEffect(() => {
            if (!isLoading) {
                const hasPermission = user && (user.grant_all || requiredPermissions.every((permission) => user.permissions.includes(permission)));

                if (!hasPermission) {
                    router.push('/auth/access');
                }
            }
        }, [user, requiredPermissions, router]);

        const hasPermission = user && (user.grant_all || requiredPermissions.every((permission) => user.permissions.includes(permission)));

        if (!hasPermission) {
            return null;
        }

        return <WrappedComponent {...props} />;
    };
};
