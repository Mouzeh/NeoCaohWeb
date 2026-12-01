package cl.neotcg.buscapelea;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/**
 * Puente invisible: el botón «Jugar» de la web abre buscapelea://jugar y esta
 * pantalla abre el juego NEOTCG instalado. Si no está, lleva a la página de descargas.
 */
public class LaunchGameActivity extends Activity {
    static final String GAME_PACKAGE = "com.mouzeh.pokemontcgneo";
    static final String DOWNLOAD_URL = "https://www.neotcg.cl/descargar";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent game = getPackageManager().getLaunchIntentForPackage(GAME_PACKAGE);
        try {
            if (game != null) {
                game.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                startActivity(game);
            } else {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(DOWNLOAD_URL)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        } catch (ActivityNotFoundException ignored) {
        }
        finish();
    }
}
