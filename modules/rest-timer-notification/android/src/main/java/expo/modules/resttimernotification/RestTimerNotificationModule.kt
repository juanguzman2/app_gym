package expo.modules.resttimernotification

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class RestTimerNotificationModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("RestTimerNotification")

    // endsAtMillis llega como número de JS (Double).
    Function("show") { endsAtMillis: Double, title: String, body: String ->
      RestCountdownNotification.show(context, endsAtMillis.toLong(), title, body)
    }

    Function("hide") {
      RestCountdownNotification.hide(context)
    }

    Function("canShowInStatusBar") {
      RestCountdownNotification.canShowInStatusBar(context)
    }
  }
}
