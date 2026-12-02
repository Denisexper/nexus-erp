/**
 * Auto-discovery de permisos desde las rutas
 * Este módulo extrae automáticamente los permisos definidos en las rutas
 */

export const discoverPermissions = (routeModules) => {
    // Combinar todos los arrays de rutas
    const allRoutes = [];

    for (const module of routeModules) {
        if (module && Array.isArray(module)) {
            allRoutes.push(...module);
        }
    }

    // Extraer permisos únicos. `route.permission` normalmente es un string,
    // pero algunas rutas aceptan varios permisos alternativos (OR) y lo
    // declaran como array — ambos casos se registran en el catálogo.
    const permissions = allRoutes
        .filter(route => route.permission)  // Solo rutas con permiso definido
        .flatMap(route => {
            const codes = Array.isArray(route.permission) ? route.permission : [route.permission];

            return codes.map(code => {
                const [resource, action] = code.split('.');

                return {
                    code,                               // 'users.read'
                    resource: resource,                // 'users'
                    action: action,                    // 'read'
                    description: route.description || `${action} ${resource}`
                };
            });
        });

    // Eliminar duplicados (mismo code)
    const uniquePermissions = permissions.reduce((acc, perm) => {
        const exists = acc.find(p => p.code === perm.code);
        if (!exists) {
            acc.push(perm);
        }
        return acc;
    }, []);

    return uniquePermissions;
};

/**
 * Agrupa permisos por recurso
 * Útil para mostrar en la UI
 */
export const groupPermissionsByResource = (permissions) => {
    return permissions.reduce((acc, perm) => {
        if (!acc[perm.resource]) {
            acc[perm.resource] = [];
        }
        acc[perm.resource].push(perm);
        return acc;
    }, {});
};
