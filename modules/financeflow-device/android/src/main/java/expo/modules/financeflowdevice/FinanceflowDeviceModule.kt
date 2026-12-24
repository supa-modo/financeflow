package expo.modules.financeflowdevice

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

private const val NONCE_BYTES = 12
private const val TAG_BITS = 128
private val INBOX: Uri = Uri.parse("content://sms/inbox")

class FinanceflowDeviceModule : Module() {
  private var observer: ContentObserver? = null

  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_CONTEXT", "The app is not ready.", null)

  private fun canRead() =
    context.checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED

  override fun definition() = ModuleDefinition {
    Name("FinanceflowDevice")
    Events("onInboxChange")

    /** PBKDF2-HMAC-SHA256, 256-bit result as base64. */
    AsyncFunction("derive") { password: String, salt: String, rounds: Int ->
      val spec = PBEKeySpec(password.toCharArray(), decode(salt), rounds, 256)
      encode(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded)
    }

    /** AES-256-GCM. The result is the nonce followed by the ciphertext and tag, as base64. */
    AsyncFunction("seal") { key: String, text: String ->
      val nonce = ByteArray(NONCE_BYTES).also { SecureRandom().nextBytes(it) }
      encode(nonce + cipher(Cipher.ENCRYPT_MODE, key, nonce).doFinal(text.toByteArray(Charsets.UTF_8)))
    }

    AsyncFunction("open") { key: String, sealed: String ->
      val bytes = decode(sealed)
      if (bytes.size <= NONCE_BYTES) throw CodedException("ERR_SEALED", "The data is incomplete.", null)
      val cipher = cipher(Cipher.DECRYPT_MODE, key, bytes.copyOf(NONCE_BYTES))
      String(cipher.doFinal(bytes, NONCE_BYTES, bytes.size - NONCE_BYTES), Charsets.UTF_8)
    }

    /**
     * Inbox messages newer than [since], oldest first, from the named senders only. Other messages are
     * dropped here and never reach the rest of the app.
     */
    AsyncFunction("readMessages") { since: Double, senders: List<String> ->
      if (!canRead()) throw CodedException("ERR_PERMISSION", "Message access is off.", null)
      val wanted = senders.toHashSet()
      val found = ArrayList<Map<String, Any>>()
      context.contentResolver.query(
        INBOX, arrayOf("address", "body", "date"), "date > ?", arrayOf(since.toLong().toString()), "date ASC"
      )?.use { row ->
        while (row.moveToNext()) {
          val sender = row.getString(0) ?: continue
          if (plain(sender) !in wanted) continue
          found.add(mapOf("sender" to sender, "body" to (row.getString(1) ?: ""), "at" to row.getLong(2).toDouble()))
        }
      }
      found
    }

    OnStartObserving {
      if (observer == null && canRead()) {
        observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
          override fun onChange(selfChange: Boolean) = sendEvent("onInboxChange", emptyMap<String, Any>())
        }.also { context.contentResolver.registerContentObserver(Uri.parse("content://sms"), true, it) }
      }
    }
    OnStopObserving { stop() }
    OnDestroy { stop() }
  }

  private fun stop() {
    observer?.let { appContext.reactContext?.contentResolver?.unregisterContentObserver(it) }
    observer = null
  }

  private fun cipher(mode: Int, key: String, nonce: ByteArray): Cipher =
    Cipher.getInstance("AES/GCM/NoPadding").apply {
      init(mode, SecretKeySpec(decode(key), "AES"), GCMParameterSpec(TAG_BITS, nonce))
    }

  private fun plain(value: String) = value.lowercase().filter { it in 'a'..'z' || it in '0'..'9' }
  private fun encode(bytes: ByteArray): String = Base64.encodeToString(bytes, Base64.NO_WRAP)
  private fun decode(text: String): ByteArray = Base64.decode(text, Base64.NO_WRAP)
}
