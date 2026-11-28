const {
  withGradleProperties,
  withProjectBuildGradle,
} = require("@expo/config-plugins");

const ALIGNMENT_GUARD_MARKER =
  "// [seraphany] Java 17 alignment without KGP 1.9 bytecode";

// RN 0.76's JdkConfiguratorUtils was compiled against Kotlin 1.9 (class KotlinTopLevelExtension)
// and crashes under Kotlin 2.1.20 required by @didit-protocol/sdk-react-native.
// Disabling RN's internal alignment and applying Java/Kotlin 17 in Groovy avoids the binary clash.
const JAVA17_GROOVY_BLOCK = `${ALIGNMENT_GUARD_MARKER}
subprojects { subproject ->
    def configureJava17 = {
        subproject.android {
            compileOptions {
                sourceCompatibility JavaVersion.VERSION_17
                targetCompatibility JavaVersion.VERSION_17
            }
        }
    }
    subproject.plugins.withId("com.android.application", configureJava17)
    subproject.plugins.withId("com.android.library", configureJava17)
    subproject.pluginManager.withPlugin("org.jetbrains.kotlin.android") {
        subproject.tasks.withType(org.jetbrains.kotlin.gradle.tasks.KotlinCompile).configureEach {
            kotlinOptions {
                jvmTarget = "17"
            }
        }
    }
}`;

function withKotlin21Compat(config) {
  config = withGradleProperties(config, (mod) => {
    mod.modResults = mod.modResults.filter(
      (item) => item.key !== "react.internal.disableJavaVersionAlignment",
    );
    mod.modResults.push({
      type: "property",
      key: "react.internal.disableJavaVersionAlignment",
      value: "true",
    });
    return mod;
  });

  config = withProjectBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(ALIGNMENT_GUARD_MARKER)) {
      mod.modResults.contents = `${mod.modResults.contents}\n${JAVA17_GROOVY_BLOCK}\n`;
    }
    return mod;
  });

  return config;
}

module.exports = withKotlin21Compat;
