const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

require('../scripts/lib/utilities').log = () => {};
const helper = require('../scripts/ios/helper');

const verifyTargets = `
require 'cocoapods'

podfile = Pod::Podfile.from_file(Pathname(ARGV[0]))
project = Xcodeproj::Project.new(File.join(File.dirname(ARGV[0]), 'Pods.xcodeproj'))
key = 'IPHONEOS_DEPLOYMENT_TARGET'
pod = project.new_target(:static_library, 'Pod', :ios, '9.0')
bundle = project.new_target(:bundle, 'Resources', :ios, '13.0')
pod.build_configurations.last.build_settings[key] = '17.2'
bundle.build_configurations.last.build_settings[key] = '15.10'

installer = Struct.new(:podfile, :pods_project).new(podfile, project)
podfile.post_install!(installer)

expected = [ARGV[1], '17.2', ARGV[2], '15.10']
actual = [pod, bundle].flat_map { |target| target.build_configurations.map { |config| config.build_settings[key] } }
raise "Expected #{expected.inspect}, got #{actual.inspect}" unless actual == expected
`;

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'firebasex-ios-'));
const podFile = path.join(tempDir, 'Podfile');
try {
    for (const [platform, debugPod, debugBundle] of [
        ["deploymentTarget = '13.0'\ndeploymentTarget = '15.2'\nplatform :ios, deploymentTarget\n", '15.2', '15.2'],
        ["platform :ios, '13.1'\n", '13.1', '13.1'],
        ['', '9.0', '13.0']
    ]) {
        fs.writeFileSync(podFile, `${platform}target 'App' do\nend\n`);
        assert.equal(helper.applyPodsPostInstall({}, { podFile }), true);
        assert.equal(helper.applyPodsPostInstall({}, { podFile }), false);
        execFileSync('ruby', ['-e', verifyTargets, podFile, debugPod, debugBundle], { stdio: 'inherit' });
    }
} finally {
    fs.rmSync(podFile, { force: true });
    fs.rmdirSync(tempDir);
}
