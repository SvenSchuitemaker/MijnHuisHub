const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

module.exports = function withAdiRegistration(config) {
    return withDangerousMod(config, [
        "android",
        async (config) => {
            const projectRoot = config.modRequest.projectRoot;

            const sourceFile = path.join(
                projectRoot,
                "assets",
                "adi-registration.properties"
            );

            const targetDirectory = path.join(
                projectRoot,
                "android",
                "app",
                "src",
                "main",
                "assets"
            );

            const targetFile = path.join(
                targetDirectory,
                "adi-registration.properties"
            );

            if (!fs.existsSync(sourceFile)) {
                throw new Error(
                    "Het bestand assets/adi-registration.properties bestaat niet."
                );
            }

            fs.mkdirSync(targetDirectory, { recursive: true });
            fs.copyFileSync(sourceFile, targetFile);

            return config;
        },
    ]);
};