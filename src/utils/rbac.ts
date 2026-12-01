export type RoleCode =
  | 'super_admin'
  | 'owner'
  | 'md'
  | 'accounts_manager'
  | 'architect'
  | 'estimator'
  | 'pm'
  | 'employee'
  | 'viewer';

export interface RoleDefinition {
  code: RoleCode | string;
  name: string;
  description: string;
  permissions: string[];
}

export function hasPermission(permissions: readonly string[] | undefined, permission: string): boolean {
  return Array.isArray(permissions) && permissions.includes(permission);
}
