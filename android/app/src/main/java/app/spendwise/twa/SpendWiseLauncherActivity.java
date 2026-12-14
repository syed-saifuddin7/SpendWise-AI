package app.spendwise.twa;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

/**
 * Opens the SpendWise PWA inside a verified Trusted Web Activity. Chrome
 * verifies this app through /.well-known/assetlinks.json before hiding the
 * browser toolbar.
 */
public class SpendWiseLauncherActivity extends LauncherActivity {
}
