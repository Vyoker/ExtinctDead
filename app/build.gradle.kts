plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.extinctdead"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.extinctdead"
        minSdk = 24
        targetSdk = 34
        versionCode = 6
        versionName = "1.0.4"
    }

    signingConfigs {
        create("release") {
            val keystoreFile = rootProject.file("keystore.keystore")
            if (keystoreFile.exists()) {
                storeFile = keystoreFile
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = System.getenv("KEY_ALIAS")
                keyPassword = System.getenv("KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Keystore permanen (workflow v1.0.2) bila ada, kalau tidak ada
            // jatuh ke debug supaya build tetap jalan dan APK bisa diinstal.
            if (rootProject.file("keystore.keystore").exists()) {
                signingConfig = signingConfigs.getByName("release")
            } else {
                signingConfig = signingConfigs.getByName("debug")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
}

