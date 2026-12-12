// Response types derived from the generated schema. Never hand-type these.
import type { paths } from '../api/schema';

type Json<R> = R extends { content: { 'application/json': infer B } } ? B : never;
export type Ok<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends { responses: { 200: infer R } } ? Json<R> : never;

export type Lead = Ok<'/api/leads/{id}', 'get'>;
export type LeadRow = Ok<'/api/leads', 'get'>['items'][number];
export type Task = Ok<'/api/tasks', 'get'>['items'][number];
export type Rental = Ok<'/api/rentals/{id}', 'get'>;
export type Sale = Ok<'/api/sales/{id}', 'get'>;
export type SleepStudy = Ok<'/api/sleep-studies/{id}', 'get'>;
export type Payment = Ok<'/api/payments/{id}', 'get'>;
export type Commission = Ok<'/api/commissions', 'get'>['items'][number];
export type Refund = Ok<'/api/refunds/{id}', 'get'>;
export type Branch = NonNullable<Ok<'/api/auth/me', 'get'>['branch']>;
