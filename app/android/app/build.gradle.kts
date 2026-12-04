import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Upload key lives outside the repo (android/key.properties + the .jks file,
// both git-ignored; originals in the company password manager).
val keyProps = Properties().apply {
    val f = rootProject.file("key.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "`in`.rentnook.app"
    compileSdk = 36
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "`in`.rentnook.app"
        minSdk = 24 // Android 7.0
        targetSdk = 36 // Play requirement from 31 Aug 2026
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        manifestPlaceholders["appLinkHost"] = "www.rentnook.in"
        // Truecaller client id is public (bound to package + signing cert in
        // the Truecaller console). Pass it with -PtruecallerClientId=... or the
        // TRUECALLER_CLIENT_ID env var; empty means the button stays hidden.
        manifestPlaceholders["truecallerClientId"] =
            (project.findProperty("truecallerClientId") as String?) ?: System.getenv("TRUECALLER_CLIENT_ID") ?: ""
    }

    flavorDimensions += "env"
    productFlavors {
        create("dev") {
            dimension = "env"
            applicationIdSuffix = ".dev"
            resValue("string", "app_name", "Quickett Dev")
            manifestPlaceholders["appLinkHost"] = "localhost"
        }
        create("staging") {
            dimension = "env"
            applicationIdSuffix = ".staging"
            resValue("string", "app_name", "Quickett Staging")
            manifestPlaceholders["appLinkHost"] = "staging-www.rentnook.in"
        }
        create("prod") {
            dimension = "env"
            resValue("string", "app_name", "Quickett")
        }
    }

    signingConfigs {
        create("release") {
            if (keyProps.isNotEmpty()) {
                storeFile = file(keyProps.getProperty("storeFile"))
                storePassword = keyProps.getProperty("storePassword")
                keyAlias = keyProps.getProperty("keyAlias")
                keyPassword = keyProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isDebuggable = false
            isMinifyEnabled = true // R8
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Never ship a debug-signed build: Play rejects it. Without key.properties a
            // release build stops here (debug and profile builds are unaffected).
            if (keyProps.isEmpty() && gradle.startParameter.taskNames.any { it.contains("Release", ignoreCase = true) }) {
                throw GradleException("android/key.properties is missing: a release build must be signed with the upload key.")
            }
            signingConfig = if (keyProps.isNotEmpty()) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }

    packaging {
        // 16 KB page-size support (Play requirement for Android 15+ targets).
        jniLibs.useLegacyPackaging = false
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
