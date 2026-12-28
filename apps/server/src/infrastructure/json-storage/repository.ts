import type { JsonDocumentEnvelope } from '@vacif/types';

/**
 * Repository abstraction so JSON File Storage can be replaced
 * with a relational/document database in the future without altering domain logic.
 */
export interface DocumentRepository<TData> {
  readonly fileName: string;
  readonly schemaVersion: number;
  read(): Promise<JsonDocumentEnvelope<TData>>;
  write(data: TData): Promise<JsonDocumentEnvelope<TData>>;
  update(
    updater: (current: TData, envelope: JsonDocumentEnvelope<TData>) => TData | Promise<TData>,
  ): Promise<JsonDocumentEnvelope<TData>>;
  backup(label?: string): Promise<string>;
}
