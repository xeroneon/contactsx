/**
 * ContactsX API contract (docs/PLAN.md §3). Source of truth for the `/api/v1`
 * JSON surface, shared by the API, the web app and the native Android client.
 * JSON fixtures under `fixtures/` are validated against these schemas in both
 * the TS and Kotlin test suites so the clients cannot drift.
 */
import { z } from 'zod'

export const API_VERSION = 'v1'
export const API_PREFIX = `/api/${API_VERSION}`

export const ERROR_CODES = {
  validation: 'validation_error',
  authRequired: 'auth_required',
  invalidCredentials: 'invalid_credentials',
  emailTaken: 'email_taken',
  signupDisabled: 'signup_disabled',
  accountDisabled: 'account_disabled',
  csrfRejected: 'csrf_rejected',
  notFound: 'not_found',
  forbidden: 'forbidden',
  conflict: 'conflict',
  rateLimited: 'rate_limited',
  payloadTooLarge: 'payload_too_large',
  internal: 'internal_error',
} as const
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES]

/** All timestamps in JSON are ISO-8601 UTC strings; DB stores unix ms. */
export const isoTimestampSchema = z.iso.datetime()

// ── Envelopes ────────────────────────────────────────────────────────────────
export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
})
export const apiErrorEnvelopeSchema = z.object({
  ok: z.literal(false),
  error: apiErrorSchema,
})
export const okEnvelope = <T extends z.ZodType>(data: T) =>
  z.object({ ok: z.literal(true), data })

// ── Health ───────────────────────────────────────────────────────────────────
export const healthDataSchema = z.object({
  name: z.literal('contactsx'),
  version: z.string(),
  status: z.literal('ok'),
  time: isoTimestampSchema,
})
export const healthResponseSchema = okEnvelope(healthDataSchema)

// ── Identity ─────────────────────────────────────────────────────────────────
export const userRoleSchema = z.enum(['admin', 'user'])
export const publicUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  role: userRoleSchema,
  createdAt: isoTimestampSchema,
})
export const clientKindSchema = z.enum(['browser', 'device'])
export const sessionInfoSchema = z.object({
  id: z.string(),
  kind: clientKindSchema,
  deviceName: z.string().nullable(),
  createdAt: isoTimestampSchema,
  lastUsedAt: isoTimestampSchema,
  expiresAt: isoTimestampSchema,
})
export const signupRequestSchema = z.object({
  email: z.string().min(3).max(254),
  password: z.string().min(1).max(200),
  displayName: z.string().max(80).optional(),
  client: clientKindSchema.optional(),
  deviceName: z.string().max(80).optional(),
})
export const loginRequestSchema = z.object({
  email: z.string().min(3).max(254),
  password: z.string().min(1).max(200),
  client: clientKindSchema.optional(),
  deviceName: z.string().max(80).optional(),
})
export const authDataSchema = z.object({
  user: publicUserSchema,
  session: sessionInfoSchema,
  /** Present once for `client: "device"` logins only. */
  token: z.string().optional(),
})
export const authResponseSchema = okEnvelope(authDataSchema)
export const meDataSchema = z.object({
  user: publicUserSchema,
  session: sessionInfoSchema,
})
export const meResponseSchema = okEnvelope(meDataSchema)
export const logoutResponseSchema = okEnvelope(z.object({ revoked: z.literal(true) }))
export const sessionListItemSchema = sessionInfoSchema.extend({ current: z.boolean() })
export const sessionsResponseSchema = okEnvelope(
  z.object({ sessions: z.array(sessionListItemSchema) }),
)
export const revokeOthersResponseSchema = okEnvelope(
  z.object({ revoked: z.number().int().nonnegative() }),
)
export const passwordChangeRequestSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(1).max(200),
})
export const passwordChangeResponseSchema = okEnvelope(z.object({ changed: z.literal(true) }))
export const calendarFeedSchema = z.object({
  url: z.string(),
  token: z.string(),
})
export const calendarFeedResponseSchema = okEnvelope(calendarFeedSchema)

// ── Labels ───────────────────────────────────────────────────────────────────
export const labelSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  shared: z.boolean().default(false),
  contactCount: z.number().int().nonnegative(),
})
export const labelInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  shared: z.boolean().optional(),
})
export const labelUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  shared: z.boolean().optional(),
})
export const labelsResponseSchema = okEnvelope(z.object({ labels: z.array(labelSchema) }))
export const labelResponseSchema = okEnvelope(z.object({ label: labelSchema }))

// ── Contact entries ──────────────────────────────────────────────────────────
const labelText = z.string().trim().max(40).optional()

export const emailInputSchema = z.object({
  label: labelText,
  value: z.string().trim().min(1).max(320),
  primary: z.boolean().optional(),
})
export const phoneInputSchema = z.object({
  label: labelText,
  value: z.string().trim().min(1).max(80),
  primary: z.boolean().optional(),
})
export const addressInputSchema = z.object({
  label: labelText,
  street: z.string().trim().max(300).optional(),
  city: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  postalCode: z.string().trim().max(40).optional(),
  country: z.string().trim().max(120).optional(),
  primary: z.boolean().optional(),
})
export const urlInputSchema = z.object({
  label: labelText,
  value: z.string().trim().min(1).max(500),
})
export const relationInputSchema = z.object({
  label: z.string().trim().max(60).optional(),
  name: z.string().trim().min(1).max(160),
})
export const dateInputSchema = z.object({
  label: z.string().trim().max(60).optional(),
  value: z.string().trim().min(1).max(80),
})

export const emailEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string(),
  primary: z.boolean(),
})
export const phoneEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string(),
  primary: z.boolean(),
})
export const addressEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  street: z.string(),
  city: z.string(),
  region: z.string(),
  postalCode: z.string(),
  country: z.string(),
  primary: z.boolean(),
})
export const urlEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string(),
})
export const relationEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  name: z.string(),
})
export const dateEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string(),
})

const textField = z.string().trim().max(160).nullish()
const longField = z.string().trim().max(8000).nullish()

export const contactInputSchema = z.object({
  prefix: textField,
  givenName: textField,
  middleName: textField,
  familyName: textField,
  suffix: textField,
  displayName: textField,
  nickname: textField,
  company: textField,
  jobTitle: textField,
  department: textField,
  notes: longField,
  birthday: textField,
  anniversary: textField,
  gender: z.string().trim().max(40).nullish(),
  phoneticGivenName: textField,
  phoneticMiddleName: textField,
  phoneticFamilyName: textField,
  starred: z.boolean().optional(),
  emails: z.array(emailInputSchema).max(50).optional(),
  phones: z.array(phoneInputSchema).max(50).optional(),
  addresses: z.array(addressInputSchema).max(50).optional(),
  urls: z.array(urlInputSchema).max(50).optional(),
  relations: z.array(relationInputSchema).max(50).optional(),
  dates: z.array(dateInputSchema).max(50).optional(),
  labelIds: z.array(z.string()).max(60).optional(),
})

export const contactSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  prefix: z.string(),
  givenName: z.string(),
  middleName: z.string(),
  familyName: z.string(),
  suffix: z.string(),
  nickname: z.string(),
  company: z.string(),
  jobTitle: z.string(),
  department: z.string(),
  notes: z.string(),
  birthday: z.string(),
  anniversary: z.string(),
  gender: z.string().default(''),
  phoneticGivenName: z.string().default(''),
  phoneticMiddleName: z.string().default(''),
  phoneticFamilyName: z.string().default(''),
  starred: z.boolean(),
  hasPhoto: z.boolean(),
  photoUpdatedAt: isoTimestampSchema.nullable(),
  emails: z.array(emailEntrySchema),
  phones: z.array(phoneEntrySchema),
  addresses: z.array(addressEntrySchema),
  urls: z.array(urlEntrySchema),
  relations: z.array(relationEntrySchema),
  dates: z.array(dateEntrySchema).default([]),
  labels: z.array(labelSchema.omit({ contactCount: true })),
  /** Present when another user shared this contact with the viewer (owner email). */
  sharedBy: z.string().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
})

export const contactSummarySchema = z.object({
  id: z.string(),
  displayName: z.string(),
  givenName: z.string(),
  familyName: z.string(),
  company: z.string(),
  primaryEmail: z.string(),
  primaryPhone: z.string(),
  starred: z.boolean(),
  hasPhoto: z.boolean(),
  photoUpdatedAt: isoTimestampSchema.nullable(),
  labels: z.array(labelSchema.omit({ contactCount: true })),
  /** Server-recorded usage count (MailX autocomplete ranking); present on new servers. */
  useCount: z.number().int().nonnegative().optional(),
  sharedBy: z.string().optional(),
  updatedAt: isoTimestampSchema,
})

export const contactsListDataSchema = z.object({
  contacts: z.array(contactSummarySchema),
  /** Full records when the client asks for ?details=1 — makes opening a contact instant. */
  details: z.array(contactSchema).optional(),
  total: z.number().int().nonnegative(),
  /** Label counts are included so clients can paint the sidebar without a second call. */
  labels: z.array(labelSchema),
  /** Number of contacts waiting in Trash (0 when omitted by older servers). */
  trashCount: z.number().int().nonnegative().default(0),
})
export const trashedContactSummarySchema = contactSummarySchema.extend({
  deletedAt: isoTimestampSchema,
})
export const trashListDataSchema = z.object({
  contacts: z.array(trashedContactSummarySchema),
  total: z.number().int().nonnegative(),
})
export const trashListResponseSchema = okEnvelope(trashListDataSchema)
export const emptyTrashResponseSchema = okEnvelope(
  z.object({ purged: z.number().int().nonnegative() }),
)
export const contactsListResponseSchema = okEnvelope(contactsListDataSchema)
export const contactResponseSchema = okEnvelope(z.object({ contact: contactSchema }))
export const deleteResponseSchema = okEnvelope(z.object({ deleted: z.literal(true) }))
export const starRequestSchema = z.object({ starred: z.boolean() })
export const contactSortSchema = z.enum(['name', 'first', 'last', 'company'])
export const bulkContactsActionSchema = z.enum([
  'delete',
  'restore',
  'purge',
  'label_add',
  'label_remove',
])
export const bulkContactsRequestSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(500),
  action: bulkContactsActionSchema,
  labelId: z.string().min(1).optional(),
})
export const bulkContactsResponseSchema = okEnvelope(
  z.object({ affected: z.number().int().nonnegative() }),
)
export const photoResponseSchema = okEnvelope(
  z.object({ hasPhoto: z.boolean(), photoUpdatedAt: isoTimestampSchema.nullable() }),
)

// ── Duplicates / merge ───────────────────────────────────────────────────────
export const duplicateGroupSchema = z.object({
  reason: z.enum(['email', 'phone', 'name']),
  key: z.string(),
  contacts: z.array(contactSummarySchema),
})
export const duplicatesResponseSchema = okEnvelope(
  z.object({ groups: z.array(duplicateGroupSchema) }),
)
export const mergeRequestSchema = z.object({
  primaryId: z.string().min(1),
  mergeIds: z.array(z.string().min(1)).min(1).max(20),
})

// ── Import / export ──────────────────────────────────────────────────────────
export const importFormatSchema = z.enum(['google_csv', 'vcard', 'csv_mapped'])
export const csvImportFieldSchema = z.enum([
  'givenName',
  'middleName',
  'familyName',
  'displayName',
  'nickname',
  'email',
  'phone',
  'company',
  'jobTitle',
  'department',
  'notes',
  'birthday',
  'gender',
  'phoneticGivenName',
  'phoneticMiddleName',
  'phoneticFamilyName',
  'labels',
  'address',
  'website',
])
const mappingColumn = z.string().min(1).max(120).optional()
export const importMappingSchema = z.object({
  givenName: mappingColumn,
  middleName: mappingColumn,
  familyName: mappingColumn,
  displayName: mappingColumn,
  nickname: mappingColumn,
  email: mappingColumn,
  phone: mappingColumn,
  company: mappingColumn,
  jobTitle: mappingColumn,
  department: mappingColumn,
  notes: mappingColumn,
  birthday: mappingColumn,
  gender: mappingColumn,
  phoneticGivenName: mappingColumn,
  phoneticMiddleName: mappingColumn,
  phoneticFamilyName: mappingColumn,
  labels: mappingColumn,
  address: mappingColumn,
  website: mappingColumn,
})
export const importRequestSchema = z.object({
  format: importFormatSchema,
  data: z.string().min(1),
  mapping: importMappingSchema.optional(),
})
export const importResponseSchema = okEnvelope(
  z.object({
    imported: z.number().int().nonnegative(),
    merged: z.number().int().nonnegative(),
    skipped: z.number().int().nonnegative(),
    labelsCreated: z.array(z.string()),
    errors: z.array(z.string()),
  }),
)
export const importPreviewRequestSchema = z.object({
  format: importFormatSchema,
  data: z.string().min(1),
  mapping: importMappingSchema.optional(),
})
export const importPreviewResponseSchema = okEnvelope(
  z.object({
    total: z.number().int().nonnegative(),
    newContacts: z.number().int().nonnegative(),
    merged: z.number().int().nonnegative(),
    skipped: z.number().int().nonnegative(),
    labelsToCreate: z.array(z.string()),
    sample: z.array(
      z.object({ displayName: z.string(), email: z.string(), phone: z.string() }),
    ),
  }),
)
export const quickContactRequestSchema = z
  .object({
    email: z.string().max(254).optional(),
    phone: z.string().max(60).optional(),
    name: z.string().max(160).optional(),
  })
  .refine((value) => Boolean(value.email?.trim() || value.phone?.trim()), {
    message: 'email or phone is required',
  })
export const quickContactResponseSchema = okEnvelope(
  z.object({ contact: contactSchema, created: z.boolean() }),
)
export const contactTouchRequestSchema = z.object({
  email: z.string().trim().min(3).max(254),
})
export const contactTouchResponseSchema = okEnvelope(
  z.object({ updated: z.number().int().nonnegative() }),
)
export const contactEventSchema = z.object({
  id: z.string(),
  contactId: z.string(),
  action: z.string(),
  note: z.string(),
  actorEmail: z.string(),
  actorName: z.string(),
  createdAt: isoTimestampSchema,
})
export const contactEventsResponseSchema = okEnvelope(
  z.object({ events: z.array(contactEventSchema) }),
)
export const adminUserSchema = publicUserSchema.extend({
  status: z.enum(['active', 'disabled']),
  sessionCount: z.number().int().nonnegative(),
  contactCount: z.number().int().nonnegative(),
})
export const adminUsersResponseSchema = okEnvelope(
  z.object({ users: z.array(adminUserSchema) }),
)
export const adminCreateUserRequestSchema = z.object({
  email: z.string().min(3).max(254),
  password: z.string().min(1).max(200),
  displayName: z.string().max(80).optional(),
  role: userRoleSchema.optional(),
})
export const adminUpdateUserRequestSchema = z
  .object({
    status: z.enum(['active', 'disabled']).optional(),
    role: userRoleSchema.optional(),
    displayName: z.string().max(80).optional(),
  })
  .refine((v) => v.status !== undefined || v.role !== undefined || v.displayName !== undefined, {
    message: 'Provide status, role or displayName.',
  })
export const adminResetPasswordRequestSchema = z.object({
  newPassword: z.string().min(1).max(200),
})
export const adminUserResponseSchema = okEnvelope(z.object({ user: adminUserSchema }))
export const adminRevokeSessionsResponseSchema = okEnvelope(
  z.object({ revoked: z.number().int().nonnegative() }),
)
export const apiTokenScopeSchema = z.enum(['read', 'write'])
export const apiTokenSchema = z.object({
  id: z.string(),
  name: z.string(),
  scope: apiTokenScopeSchema,
  createdAt: isoTimestampSchema,
  lastUsedAt: isoTimestampSchema.nullable(),
})
export const apiTokenCreateRequestSchema = z.object({
  name: z.string().trim().min(1).max(80),
  scope: apiTokenScopeSchema.optional(),
})
export const apiTokenCreateResponseSchema = okEnvelope(
  z.object({ token: z.string(), apiToken: apiTokenSchema }),
)
export const apiTokensResponseSchema = okEnvelope(
  z.object({ tokens: z.array(apiTokenSchema) }),
)
export const apiTokenRevokeResponseSchema = okEnvelope(z.object({ revoked: z.literal(true) }))
export const exportFormatSchema = z.enum(['google_csv', 'vcard'])

export type PublicUser = z.infer<typeof publicUserSchema>
export type SessionInfo = z.infer<typeof sessionInfoSchema>
export type SessionListItem = z.infer<typeof sessionListItemSchema>
export type TrashedContactSummary = z.infer<typeof trashedContactSummarySchema>
export type CalendarFeed = z.infer<typeof calendarFeedSchema>
export type ContactSort = z.infer<typeof contactSortSchema>
export type BulkContactsAction = z.infer<typeof bulkContactsActionSchema>
export type BulkContactsRequest = z.infer<typeof bulkContactsRequestSchema>
export type TrashListData = z.infer<typeof trashListDataSchema>
export type AuthData = z.infer<typeof authDataSchema>
export type MeData = z.infer<typeof meDataSchema>
export type Label = z.infer<typeof labelSchema>
export type LabelInput = z.infer<typeof labelInputSchema>
export type EmailEntry = z.infer<typeof emailEntrySchema>
export type PhoneEntry = z.infer<typeof phoneEntrySchema>
export type AddressEntry = z.infer<typeof addressEntrySchema>
export type UrlEntry = z.infer<typeof urlEntrySchema>
export type RelationEntry = z.infer<typeof relationEntrySchema>
export type ContactInput = z.infer<typeof contactInputSchema>
export type Contact = z.infer<typeof contactSchema>
export type ContactSummary = z.infer<typeof contactSummarySchema>
export type ContactsListData = z.infer<typeof contactsListDataSchema>
export type DuplicateGroup = z.infer<typeof duplicateGroupSchema>
export type ImportResult = z.infer<typeof importResponseSchema>['data']
export type ImportFormat = z.infer<typeof importFormatSchema>
export type CsvImportField = z.infer<typeof csvImportFieldSchema>
export type ImportMapping = z.infer<typeof importMappingSchema>
export type ImportPreview = z.infer<typeof importPreviewResponseSchema>['data']
export type QuickContactInput = z.infer<typeof quickContactRequestSchema>
export type ApiToken = z.infer<typeof apiTokenSchema>
export type ApiTokenScope = z.infer<typeof apiTokenScopeSchema>
export type ApiTokenCreateInput = z.infer<typeof apiTokenCreateRequestSchema>
export type ContactEvent = z.infer<typeof contactEventSchema>
export type AdminUser = z.infer<typeof adminUserSchema>
export type AdminCreateUserInput = z.infer<typeof adminCreateUserRequestSchema>
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserRequestSchema>
export type HealthData = z.infer<typeof healthDataSchema>
