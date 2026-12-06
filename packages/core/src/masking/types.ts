import { MatteType, MatteDefinition } from '../model/types';

export type { MatteType, MatteDefinition };

export interface MaskOperationConfig {
  type: MatteType;
  matteLayerId?: string;
}
