package dev.xeroneon.contactsx.data

import kotlinx.serialization.Serializable

@Serializable
data class ApiErrorDto(val code: String = "", val message: String = "")

@Serializable
data class ApiEnvelope<T>(val ok: Boolean = false, val data: T? = null, val error: ApiErrorDto? = null)

@Serializable
data class HealthData(
    val name: String = "",
    val version: String = "",
    val status: String = "",
    val time: String = "",
)

@Serializable
data class LoginRequest(
    val email: String,
    val password: String,
    val client: String = "device",
    val deviceName: String = "Android device",
)

@Serializable
data class UserDto(
    val id: String = "",
    val email: String = "",
    val displayName: String = "",
    val role: String = "user",
    val createdAt: String = "",
)

@Serializable
data class SessionDto(
    val id: String = "",
    val kind: String = "device",
    val deviceName: String? = null,
    val createdAt: String = "",
    val lastUsedAt: String = "",
    val expiresAt: String = "",
)

@Serializable
data class AuthData(val user: UserDto, val session: SessionDto? = null, val token: String? = null)

@Serializable
data class MeData(val user: UserDto, val session: SessionDto? = null)

@Serializable
data class LogoutData(val revoked: Boolean = true)

@Serializable
data class DeleteData(val deleted: Boolean = true)

@Serializable
data class StarRequest(val starred: Boolean)

@Serializable
data class LabelDto(
    val id: String,
    val name: String,
    val color: String = "#14b8a6",
    val shared: Boolean = false,
    val contactCount: Int = 0,
)

@Serializable
data class DateDto(val id: String = "", val label: String = "date", val value: String = "")

@Serializable
data class DateInput(val label: String = "date", val value: String)

@Serializable
data class EmailDto(
    val id: String = "",
    val label: String = "other",
    val value: String = "",
    val primary: Boolean = false,
)

@Serializable
data class PhoneDto(
    val id: String = "",
    val label: String = "other",
    val value: String = "",
    val primary: Boolean = false,
)

@Serializable
data class AddressDto(
    val id: String = "",
    val label: String = "other",
    val street: String = "",
    val city: String = "",
    val region: String = "",
    val postalCode: String = "",
    val country: String = "",
    val primary: Boolean = false,
)

@Serializable
data class UrlDto(
    val id: String = "",
    val label: String = "website",
    val value: String = "",
)

@Serializable
data class RelationDto(
    val id: String = "",
    val label: String = "relation",
    val name: String = "",
)

@Serializable
data class ContactDto(
    val id: String,
    val displayName: String = "",
    val prefix: String = "",
    val givenName: String = "",
    val middleName: String = "",
    val familyName: String = "",
    val suffix: String = "",
    val nickname: String = "",
    val company: String = "",
    val jobTitle: String = "",
    val department: String = "",
    val notes: String = "",
    val birthday: String = "",
    val anniversary: String = "",
    val gender: String = "",
    val phoneticGivenName: String = "",
    val phoneticMiddleName: String = "",
    val phoneticFamilyName: String = "",
    val starred: Boolean = false,
    val hasPhoto: Boolean = false,
    val photoUpdatedAt: String? = null,
    val emails: List<EmailDto> = emptyList(),
    val phones: List<PhoneDto> = emptyList(),
    val addresses: List<AddressDto> = emptyList(),
    val urls: List<UrlDto> = emptyList(),
    val relations: List<RelationDto> = emptyList(),
    val dates: List<DateDto> = emptyList(),
    val labels: List<LabelDto> = emptyList(),
    val sharedBy: String? = null,
    val createdAt: String = "",
    val updatedAt: String = "",
)

@Serializable
data class ContactSummaryDto(
    val id: String,
    val displayName: String = "",
    val givenName: String = "",
    val familyName: String = "",
    val company: String = "",
    val primaryEmail: String = "",
    val primaryPhone: String = "",
    val starred: Boolean = false,
    val hasPhoto: Boolean = false,
    val photoUpdatedAt: String? = null,
    val labels: List<LabelDto> = emptyList(),
    val useCount: Int = 0,
    val sharedBy: String? = null,
    val updatedAt: String = "",
)

@Serializable
data class ContactsListData(
    val contacts: List<ContactSummaryDto> = emptyList(),
    /** Full records when the server is asked for details=1; opens any contact instantly. */
    val details: List<ContactDto> = emptyList(),
    val total: Int = 0,
    val labels: List<LabelDto> = emptyList(),
)

@Serializable
data class ContactData(val contact: ContactDto)

@Serializable
data class ContactEventDto(
    val id: String = "",
    val contactId: String = "",
    val action: String = "",
    val note: String = "",
    val actorEmail: String = "",
    val actorName: String = "",
    val createdAt: String = "",
)

@Serializable
data class ContactEventsData(val events: List<ContactEventDto> = emptyList())

@Serializable
data class EmailInput(val label: String, val value: String, val primary: Boolean = false)

@Serializable
data class PhoneInput(val label: String, val value: String, val primary: Boolean = false)

@Serializable
data class AddressInput(
    val label: String,
    val street: String = "",
    val city: String = "",
    val region: String = "",
    val postalCode: String = "",
    val country: String = "",
    val primary: Boolean = false,
)

@Serializable
data class UrlInput(val label: String, val value: String)

@Serializable
data class RelationInput(val label: String, val name: String)

@Serializable
data class ContactInput(
    val prefix: String = "",
    val givenName: String = "",
    val middleName: String = "",
    val familyName: String = "",
    val suffix: String = "",
    val displayName: String = "",
    val nickname: String = "",
    val company: String = "",
    val jobTitle: String = "",
    val department: String = "",
    val notes: String = "",
    val birthday: String = "",
    val anniversary: String = "",
    val gender: String = "",
    val phoneticGivenName: String = "",
    val phoneticMiddleName: String = "",
    val phoneticFamilyName: String = "",
    val starred: Boolean = false,
    val emails: List<EmailInput> = emptyList(),
    val phones: List<PhoneInput> = emptyList(),
    val addresses: List<AddressInput> = emptyList(),
    val urls: List<UrlInput> = emptyList(),
    val relations: List<RelationInput> = emptyList(),
    val dates: List<DateInput> = emptyList(),
    val labelIds: List<String> = emptyList(),
)

@Serializable
data class TrashItemDto(
    val id: String,
    val displayName: String = "",
    val primaryEmail: String = "",
    val primaryPhone: String = "",
    val company: String = "",
    val hasPhoto: Boolean = false,
    val photoUpdatedAt: String? = null,
    val deletedAt: String = "",
)

@Serializable
data class TrashListData(
    val contacts: List<TrashItemDto> = emptyList(),
    val total: Int = 0,
)

@Serializable
data class EmptyTrashData(val purged: Int = 0)

@Serializable
data class LabelCreateRequest(val name: String)

@Serializable
data class LabelData(val label: LabelDto)

@Serializable
data class CalendarFeedData(val url: String = "", val token: String = "")

@Serializable
data class PhotoData(val hasPhoto: Boolean = false, val photoUpdatedAt: String? = null)

@Serializable
data class SessionListItemDto(
    val id: String = "",
    val kind: String = "device",
    val deviceName: String? = null,
    val createdAt: String = "",
    val lastUsedAt: String = "",
    val expiresAt: String = "",
    val current: Boolean = false,
)

@Serializable
data class SessionsData(val sessions: List<SessionListItemDto> = emptyList())

@Serializable
data class RevokeOthersData(val revoked: Int = 0)

@Serializable
data class PasswordChangeRequest(val currentPassword: String, val newPassword: String)

@Serializable
data class PasswordChangeData(val changed: Boolean = true)

@Serializable
data class DuplicateGroupDto(
    val reason: String = "name",
    val key: String = "",
    val contacts: List<ContactSummaryDto> = emptyList(),
)

@Serializable
data class DuplicatesData(val groups: List<DuplicateGroupDto> = emptyList())

@Serializable
data class MergeRequest(val primaryId: String, val mergeIds: List<String>)

@Serializable
data class LabelUpdateRequest(val name: String? = null, val color: String? = null, val shared: Boolean? = null)

@Serializable
data class BulkRequest(val ids: List<String>, val action: String, val labelId: String? = null)

@Serializable
data class BulkData(val affected: Int = 0)

@Serializable
data class PendingOp(
    val id: String,
    val type: String,
    val contactId: String? = null,
    val input: ContactInput? = null,
    val starred: Boolean? = null,
)

@Serializable
data class ImportRequest(val format: String, val data: String)

@Serializable
data class ImportData(
    val imported: Int = 0,
    val merged: Int = 0,
    val skipped: Int = 0,
    val labelsCreated: List<String> = emptyList(),
    val errors: List<String> = emptyList(),
)
