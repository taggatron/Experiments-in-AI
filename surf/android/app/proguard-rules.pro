# Capacitor 9 + WebView R8 / ProGuard Keep Rules
# Keep readable stack traces for Play Console crash reports
-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep WebView @JavascriptInterface bridge methods (including postMessage)
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Capacitor core bridge & plugin annotations/classes
-keep @com.getcapacitor.annotation.CapacitorPlugin class * {
    <init>(...);
    @com.getcapacitor.PluginMethod <methods>;
}
-keep class * extends com.getcapacitor.Plugin {
    <init>(...);
    @com.getcapacitor.PluginMethod <methods>;
}
-keep class com.getcapacitor.** { *; }
-dontwarn com.getcapacitor.**
