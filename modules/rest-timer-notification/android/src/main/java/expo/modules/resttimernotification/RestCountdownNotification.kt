package expo.modules.resttimernotification

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import android.os.Bundle

/**
 * Notificación fija con la cuenta regresiva del descanso.
 *
 * El cronómetro lo dibuja el sistema, así que sigue contando con la app en
 * segundo plano o la pantalla bloqueada, y la notificación se quita sola al
 * terminar el descanso. En Android 16 pide ser "notificación en vivo": el
 * cronómetro aparece junto a la hora, en la barra de estado.
 *
 * Los avisos con sonido (prepárate / a entrenar) no van aquí: los programa
 * expo-notifications con sus propios canales.
 */
internal object RestCountdownNotification {
  const val CHANNEL_ID = "descanso-cronometro-v1"
  private const val NOTIFICATION_ID = 41207

  // Android 16 (API 36).
  private const val BAKLAVA = 36

  // Lo mismo que NotificationCompat.setRequestPromotedOngoing para versiones nuevas de Android.
  private const val EXTRA_REQUEST_PROMOTED_ONGOING = "android.requestPromotedOngoing"

  /** Devuelve false si no se pudo mostrar (sin permiso, Android viejo o el descanso ya terminó). */
  fun show(context: Context, endsAtMillis: Long, title: String, body: String): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return false
    val remaining = endsAtMillis - System.currentTimeMillis()
    if (remaining <= 0 || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      manager.cancel(NOTIFICATION_ID)
      return false
    }
    if (!manager.areNotificationsEnabled()) return false
    ensureChannel(manager)

    val builder = Notification.Builder(context, CHANNEL_ID)
      .setSmallIcon(smallIcon(context))
      .setContentTitle(title)
      .setContentText(body)
      .setCategory(Notification.CATEGORY_STOPWATCH)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(true)
      .setWhen(endsAtMillis)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setTimeoutAfter(remaining)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .addExtras(Bundle().apply { putBoolean(EXTRA_REQUEST_PROMOTED_ONGOING, true) })
    if (Build.VERSION.SDK_INT >= BAKLAVA) {
      // Pide que sea notificación en vivo; el sistema decide si la promueve.
      builder.setFlag(Notification.FLAG_PROMOTED_ONGOING, true)
    }
    openAppIntent(context)?.let { builder.setContentIntent(it) }

    return try {
      manager.notify(NOTIFICATION_ID, builder.build())
      true
    } catch (e: SecurityException) {
      false
    }
  }

  fun hide(context: Context) {
    context.getSystemService(NotificationManager::class.java)?.cancel(NOTIFICATION_ID)
  }

  /**
   * Si el sistema deja mostrarla como notificación en vivo (Android 16 y que
   * no se haya apagado en los ajustes de notificaciones de la app).
   */
  fun canShowInStatusBar(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < BAKLAVA) return false
    val manager = context.getSystemService(NotificationManager::class.java) ?: return false
    return manager.canPostPromotedNotifications()
  }

  private fun ensureChannel(manager: NotificationManager) {
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    // Importancia normal (no baja) para que el ícono se vea en la barra de estado;
    // sin sonido ni vibración: eso lo hacen los avisos.
    val channel = NotificationChannel(CHANNEL_ID, "Cronómetro del descanso", NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = "Cuenta regresiva del descanso, sin sonido."
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(channel)
  }

  /** El ícono blanco que genera el plugin de expo-notifications; si no está, el de la app. */
  private fun smallIcon(context: Context): Int {
    val id = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (id != 0) id else context.applicationInfo.icon
  }

  private fun openAppIntent(context: Context): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(
      context,
      NOTIFICATION_ID,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
  }
}
