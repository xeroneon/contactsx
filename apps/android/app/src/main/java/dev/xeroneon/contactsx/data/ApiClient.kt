package dev.xeroneon.contactsx.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

val ApiJson: Json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
    explicitNulls = false
}

sealed interface ApiResult<out T> {
    data class Ok<T>(val value: T) : ApiResult<T>
    data class Err(
        val message: String,
        val code: String = "",
        val status: Int = 0,
        val network: Boolean = false,
    ) : ApiResult<Nothing>
}

/**
 * ContactsX `/api/v1` client for the native app. Bearer device tokens ride on
 * every request; every response is the shared `{ok,data}` / `{ok:false,error}`
 * envelope from `@contactsx/contract`.
 */
class ApiClient(private val http: OkHttpClient = defaultHttpClient()) {
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    private fun base(origin: String) = origin.trimEnd('/')

    private fun enc(value: String): String = URLEncoder.encode(value, "UTF-8")

    private fun buildRequest(
        origin: String,
        token: String?,
        path: String,
        method: String,
        body: String?,
    ): Request {
        val builder = Request.Builder()
            .url(base(origin) + path)
            .header("Accept", "application/json")
        if (token != null) builder.header("Authorization", "Bearer $token")
        when (method) {
            "POST" -> builder.post((body ?: "{}").toRequestBody(jsonMedia))
            "PUT" -> builder.put((body ?: "{}").toRequestBody(jsonMedia))
            "PATCH" -> builder.patch((body ?: "{}").toRequestBody(jsonMedia))
            "DELETE" -> builder.delete()
        }
        return builder.build()
    }

    private suspend fun <T> execute(
        origin: String,
        token: String?,
        path: String,
        method: String,
        body: String?,
        serializer: KSerializer<T>,
    ): ApiResult<T> = withContext(Dispatchers.IO) {
        try {
            http.newCall(buildRequest(origin, token, path, method, body)).execute().use { resp ->
                val text = resp.body?.string() ?: ""
                if (!resp.isSuccessful) {
                    val err = runCatching {
                        ApiJson.decodeFromString(
                            ApiEnvelope.serializer(ApiErrorDto.serializer()),
                            text,
                        ).error
                    }.getOrNull()
                    return@withContext ApiResult.Err(
                        err?.message ?: "Request failed (${resp.code})",
                        err?.code ?: "",
                        resp.code,
                    )
                }
                val env = runCatching {
                    ApiJson.decodeFromString(ApiEnvelope.serializer(serializer), text)
                }.getOrNull()
                val data = env?.data
                if (env?.ok == true && data != null) {
                    ApiResult.Ok(data)
                } else {
                    ApiResult.Err(env?.error?.message ?: "Unexpected response from the server.")
                }
            }
        } catch (e: IOException) {
            ApiResult.Err("Can't reach the server. Check your connection.", network = true)
        } catch (e: Exception) {
            ApiResult.Err(e.message ?: "Request failed.")
        }
    }

    suspend fun health(origin: String): ApiResult<HealthData> =
        execute(origin, null, "/api/v1/health", "GET", null, HealthData.serializer())

    suspend fun login(
        origin: String,
        email: String,
        password: String,
        deviceName: String,
    ): ApiResult<AuthData> {
        val body = ApiJson.encodeToString(
            LoginRequest.serializer(),
            LoginRequest(email.trim(), password, "device", deviceName),
        )
        return execute(origin, null, "/api/v1/auth/login", "POST", body, AuthData.serializer())
    }

    suspend fun me(origin: String, token: String): ApiResult<MeData> =
        execute(origin, token, "/api/v1/auth/me", "GET", null, MeData.serializer())

    suspend fun logout(origin: String, token: String): ApiResult<LogoutData> =
        execute(origin, token, "/api/v1/auth/logout", "POST", "{}", LogoutData.serializer())

    suspend fun listContacts(
        origin: String,
        token: String,
        q: String? = null,
        labelId: String? = null,
        starred: Boolean = false,
    ): ApiResult<ContactsListData> {
        val params = buildList {
            if (!q.isNullOrBlank()) add("q=${enc(q)}")
            if (!labelId.isNullOrBlank()) add("labelId=${enc(labelId)}")
            if (starred) add("starred=1")
            add("details=1")
        }
        val qs = if (params.isEmpty()) "" else "?" + params.joinToString("&")
        return execute(origin, token, "/api/v1/contacts$qs", "GET", null, ContactsListData.serializer())
    }

    suspend fun getContact(origin: String, token: String, id: String): ApiResult<ContactData> =
        execute(origin, token, "/api/v1/contacts/${enc(id)}", "GET", null, ContactData.serializer())

    suspend fun getContactEvents(origin: String, token: String, id: String): ApiResult<ContactEventsData> =
        execute(origin, token, "/api/v1/contacts/${enc(id)}/events", "GET", null, ContactEventsData.serializer())

    suspend fun createContact(origin: String, token: String, input: ContactInput): ApiResult<ContactData> {
        val body = ApiJson.encodeToString(ContactInput.serializer(), input)
        return execute(origin, token, "/api/v1/contacts", "POST", body, ContactData.serializer())
    }

    suspend fun updateContact(
        origin: String,
        token: String,
        id: String,
        input: ContactInput,
    ): ApiResult<ContactData> {
        val body = ApiJson.encodeToString(ContactInput.serializer(), input)
        return execute(origin, token, "/api/v1/contacts/${enc(id)}", "PUT", body, ContactData.serializer())
    }

    suspend fun deleteContact(origin: String, token: String, id: String): ApiResult<DeleteData> =
        execute(origin, token, "/api/v1/contacts/${enc(id)}", "DELETE", null, DeleteData.serializer())

    suspend fun starContact(
        origin: String,
        token: String,
        id: String,
        starred: Boolean,
    ): ApiResult<ContactData> {
        val body = ApiJson.encodeToString(StarRequest.serializer(), StarRequest(starred))
        return execute(origin, token, "/api/v1/contacts/${enc(id)}/star", "PATCH", body, ContactData.serializer())
    }

    suspend fun listTrash(origin: String, token: String): ApiResult<TrashListData> =
        execute(origin, token, "/api/v1/contacts/trash", "GET", null, TrashListData.serializer())

    suspend fun restoreContact(origin: String, token: String, id: String): ApiResult<ContactData> =
        execute(origin, token, "/api/v1/contacts/${enc(id)}/restore", "POST", "{}", ContactData.serializer())

    suspend fun purgeContact(origin: String, token: String, id: String): ApiResult<DeleteData> =
        execute(origin, token, "/api/v1/contacts/${enc(id)}/purge", "DELETE", null, DeleteData.serializer())

    suspend fun emptyTrash(origin: String, token: String): ApiResult<EmptyTrashData> =
        execute(origin, token, "/api/v1/contacts/trash", "DELETE", null, EmptyTrashData.serializer())

    suspend fun createLabel(origin: String, token: String, name: String): ApiResult<LabelData> {
        val body = ApiJson.encodeToString(LabelCreateRequest.serializer(), LabelCreateRequest(name))
        return execute(origin, token, "/api/v1/labels", "POST", body, LabelData.serializer())
    }

    suspend fun deleteLabel(origin: String, token: String, id: String): ApiResult<DeleteData> =
        execute(origin, token, "/api/v1/labels/${enc(id)}", "DELETE", null, DeleteData.serializer())

    suspend fun calendarFeed(origin: String, token: String): ApiResult<CalendarFeedData> =
        execute(origin, token, "/api/v1/calendar-feed", "GET", null, CalendarFeedData.serializer())

    private suspend fun uploadBytes(
        origin: String,
        token: String,
        path: String,
        method: String,
        bytes: ByteArray,
        mime: String,
        serializer: KSerializer<PhotoData>,
    ): ApiResult<PhotoData> = withContext(Dispatchers.IO) {
        try {
            val builder = Request.Builder()
                .url(base(origin) + path)
                .header("Authorization", "Bearer $token")
                .header("Accept", "application/json")
            val body = bytes.toRequestBody(mime.toMediaType())
            if (method == "PUT") builder.put(body) else builder.post(body)
            http.newCall(builder.build()).execute().use { resp ->
                val text = resp.body?.string() ?: ""
                if (!resp.isSuccessful) {
                    val err = runCatching {
                        ApiJson.decodeFromString(ApiEnvelope.serializer(ApiErrorDto.serializer()), text).error
                    }.getOrNull()
                    return@withContext ApiResult.Err(
                        err?.message ?: "Upload failed (${resp.code})",
                        err?.code ?: "",
                        resp.code,
                    )
                }
                val env = runCatching {
                    ApiJson.decodeFromString(ApiEnvelope.serializer(serializer), text)
                }.getOrNull()
                if (env?.ok == true && env.data != null) ApiResult.Ok(env.data)
                else ApiResult.Err("Unexpected response from the server.")
            }
        } catch (e: IOException) {
            ApiResult.Err("Can't reach the server. Check your connection.", network = true)
        } catch (e: Exception) {
            ApiResult.Err(e.message ?: "Upload failed.")
        }
    }

    suspend fun uploadPhoto(
        origin: String,
        token: String,
        id: String,
        bytes: ByteArray,
        mime: String,
    ): ApiResult<PhotoData> =
        uploadBytes(origin, token, "/api/v1/contacts/${enc(id)}/photo", "PUT", bytes, mime, PhotoData.serializer())

    suspend fun deletePhoto(origin: String, token: String, id: String): ApiResult<PhotoData> =
        execute(origin, token, "/api/v1/contacts/${enc(id)}/photo", "DELETE", null, PhotoData.serializer())

    suspend fun fetchPhoto(
        origin: String,
        token: String,
        id: String,
        updatedAt: String?,
    ): ByteArray? = withContext(Dispatchers.IO) {
        try {
            val url = base(origin) + "/api/v1/contacts/${enc(id)}/photo?t=${enc(updatedAt ?: "0")}"
            val req = Request.Builder().url(url).header("Authorization", "Bearer $token").build()
            http.newCall(req).execute().use { resp ->
                if (resp.isSuccessful) resp.body?.bytes() else null
            }
        } catch (e: Exception) {
            null
        }
    }

    suspend fun sessions(origin: String, token: String): ApiResult<SessionsData> =
        execute(origin, token, "/api/v1/auth/sessions", "GET", null, SessionsData.serializer())

    suspend fun revokeSession(origin: String, token: String, id: String): ApiResult<DeleteData> =
        execute(origin, token, "/api/v1/auth/sessions/${enc(id)}", "DELETE", null, DeleteData.serializer())

    suspend fun revokeOtherSessions(origin: String, token: String): ApiResult<RevokeOthersData> =
        execute(origin, token, "/api/v1/auth/sessions/revoke-others", "POST", "{}", RevokeOthersData.serializer())

    suspend fun changePassword(
        origin: String,
        token: String,
        currentPassword: String,
        newPassword: String,
    ): ApiResult<PasswordChangeData> {
        val body = ApiJson.encodeToString(
            PasswordChangeRequest.serializer(),
            PasswordChangeRequest(currentPassword, newPassword),
        )
        return execute(origin, token, "/api/v1/auth/password", "POST", body, PasswordChangeData.serializer())
    }

    suspend fun updateLabel(
        origin: String,
        token: String,
        id: String,
        name: String?,
        color: String?,
        shared: Boolean? = null,
    ): ApiResult<LabelData> {
        val body = ApiJson.encodeToString(
            LabelUpdateRequest.serializer(),
            LabelUpdateRequest(name, color, shared),
        )
        return execute(origin, token, "/api/v1/labels/${enc(id)}", "PATCH", body, LabelData.serializer())
    }

    suspend fun bulkContacts(
        origin: String,
        token: String,
        ids: List<String>,
        action: String,
        labelId: String? = null,
    ): ApiResult<BulkData> {
        val body = ApiJson.encodeToString(
            BulkRequest.serializer(),
            BulkRequest(ids, action, labelId),
        )
        return execute(origin, token, "/api/v1/contacts/bulk", "POST", body, BulkData.serializer())
    }

    suspend fun importContacts(
        origin: String,
        token: String,
        format: String,
        data: String,
    ): ApiResult<ImportData> {
        val body = ApiJson.encodeToString(ImportRequest.serializer(), ImportRequest(format, data))
        return execute(origin, token, "/api/v1/import", "POST", body, ImportData.serializer())
    }

    suspend fun exportContacts(origin: String, token: String, format: String): ApiResult<ByteArray> =
        withContext(Dispatchers.IO) {
            try {
                val req = Request.Builder()
                    .url(base(origin) + "/api/v1/export?format=" + enc(format))
                    .header("Authorization", "Bearer $token")
                    .build()
                http.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        val text = resp.body?.string() ?: ""
                        val err = runCatching {
                            ApiJson.decodeFromString(
                                ApiEnvelope.serializer(ApiErrorDto.serializer()),
                                text,
                            ).error
                        }.getOrNull()
                        ApiResult.Err(
                            err?.message ?: "Export failed (${resp.code})",
                            err?.code ?: "",
                            resp.code,
                        )
                    } else {
                        ApiResult.Ok(resp.body?.bytes() ?: ByteArray(0))
                    }
                }
            } catch (e: IOException) {
                ApiResult.Err("Can't reach the server. Check your connection.", network = true)
            } catch (e: Exception) {
                ApiResult.Err(e.message ?: "Export failed.")
            }
        }

    suspend fun duplicates(origin: String, token: String): ApiResult<DuplicatesData> =
        execute(origin, token, "/api/v1/duplicates", "GET", null, DuplicatesData.serializer())

    suspend fun mergeContacts(
        origin: String,
        token: String,
        primaryId: String,
        mergeIds: List<String>,
    ): ApiResult<ContactData> {
        val body = ApiJson.encodeToString(MergeRequest.serializer(), MergeRequest(primaryId, mergeIds))
        return execute(origin, token, "/api/v1/contacts/merge", "POST", body, ContactData.serializer())
    }

    companion object {
        fun defaultHttpClient(): OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build()
    }
}
