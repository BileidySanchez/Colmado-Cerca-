package io.ionic.starter;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ColmadoBle")
public class ColmadoBlePlugin extends Plugin {

    @PluginMethod
    public void consultarCompatibilidad(PluginCall call) {
        JSObject resultado = new JSObject();
        resultado.put("apiAndroid", Build.VERSION.SDK_INT);
        resultado.put(
            "soportaBle",
            getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)
        );
        resultado.put(
            "permisoAnunciar",
            Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
                getContext().checkSelfPermission(Manifest.permission.BLUETOOTH_ADVERTISE) == PackageManager.PERMISSION_GRANTED
        );
        call.resolve(resultado);
    }
}
