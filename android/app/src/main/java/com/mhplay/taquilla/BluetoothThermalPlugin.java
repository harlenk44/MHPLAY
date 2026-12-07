package com.mhplay.taquilla;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.os.Build;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.OutputStream;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "BluetoothThermal",
    permissions = {
        @Permission(
            alias = "bluetooth",
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            }
        )
    }
)
public class BluetoothThermalPlugin extends Plugin {

    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private BluetoothAdapter getBluetoothAdapter() {
        Context ctx = getContext();
        if (ctx != null) {
            BluetoothManager manager = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
            if (manager != null) {
                return manager.getAdapter();
            }
        }
        return BluetoothAdapter.getDefaultAdapter();
    }

    private boolean hasBluetoothPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return getPermissionState("bluetooth") == PermissionState.GRANTED;
    }

    @PluginMethod
    public void getPairedDevices(PluginCall call) {
        if (!hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "onBluetoothPermissionForList");
            return;
        }
        resolvePairedDevices(call);
    }

    @PermissionCallback
    private void onBluetoothPermissionForList(PluginCall call) {
        if (!hasBluetoothPermission()) {
            call.reject("Permiso de Bluetooth denegado. Habilita 'Dispositivos cercanos' para MHplay Taquilla.");
            return;
        }
        resolvePairedDevices(call);
    }

    @SuppressLint("MissingPermission")
    private void resolvePairedDevices(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            call.reject("Este teléfono no cuenta con adaptador Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("El Bluetooth está apagado. Enciéndelo en los ajustes del teléfono.");
            return;
        }

        JSArray list = new JSArray();
        Set<BluetoothDevice> bonded = adapter.getBondedDevices();
        if (bonded != null) {
            for (BluetoothDevice dev : bonded) {
                JSObject item = new JSObject();
                String name = dev.getName();
                item.put("name", (name != null && !name.trim().isEmpty()) ? name.trim() : dev.getAddress());
                item.put("address", dev.getAddress());
                item.put("bonded", true);
                list.put(item);
            }
        }

        JSObject ret = new JSObject();
        ret.put("devices", list);
        call.resolve(ret);
    }

    @PluginMethod
    public void testConnection(PluginCall call) {
        if (!hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "onBluetoothPermissionForTest");
            return;
        }
        executeTestConnection(call);
    }

    @PermissionCallback
    private void onBluetoothPermissionForTest(PluginCall call) {
        if (!hasBluetoothPermission()) {
            call.reject("Permiso de Bluetooth denegado.");
            return;
        }
        executeTestConnection(call);
    }

    @SuppressLint("MissingPermission")
    private void executeTestConnection(final PluginCall call) {
        final String address = call.getString("address", "").trim();
        if (address.isEmpty()) {
            call.reject("Debes indicar la dirección MAC de la impresora Bluetooth.");
            return;
        }

        executor.execute(new Runnable() {
            @Override
            public void run() {
                BluetoothSocket socket = null;
                try {
                    BluetoothAdapter adapter = getBluetoothAdapter();
                    if (adapter == null || !adapter.isEnabled()) {
                        call.reject("Enciende el Bluetooth del teléfono antes de probar.");
                        return;
                    }
                    BluetoothDevice device = adapter.getRemoteDevice(address);
                    if (adapter.isDiscovering()) {
                        adapter.cancelDiscovery();
                    }
                    socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                    socket.connect();

                    String name = device.getName();
                    JSObject ret = new JSObject();
                    ret.put("ok", true);
                    ret.put("name", (name != null && !name.trim().isEmpty()) ? name.trim() : address);
                    call.resolve(ret);
                } catch (Exception ex) {
                    call.reject("No se pudo conectar con la impresora (" + address + "): " + ex.getMessage());
                } finally {
                    if (socket != null) {
                        try {
                            socket.close();
                        } catch (Exception ignored) {
                        }
                    }
                }
            }
        });
    }

    @PluginMethod
    public void printBase64(PluginCall call) {
        if (!hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "onBluetoothPermissionForPrint");
            return;
        }
        executePrintBase64(call);
    }

    @PermissionCallback
    private void onBluetoothPermissionForPrint(PluginCall call) {
        if (!hasBluetoothPermission()) {
            call.reject("Permiso de Bluetooth denegado para imprimir.");
            return;
        }
        executePrintBase64(call);
    }

    @SuppressLint("MissingPermission")
    private void executePrintBase64(final PluginCall call) {
        final String address = call.getString("address", "").trim();
        final String b64Data = call.getString("data", "");
        if (address.isEmpty()) {
            call.reject("No hay impresora Bluetooth seleccionada.");
            return;
        }
        if (b64Data == null || b64Data.isEmpty()) {
            call.reject("No hay datos ESC/POS para imprimir.");
            return;
        }

        final byte[] rawBytes;
        try {
            rawBytes = Base64.decode(b64Data, Base64.DEFAULT);
        } catch (Exception ex) {
            call.reject("Datos ESC/POS inválidos: " + ex.getMessage());
            return;
        }

        executor.execute(new Runnable() {
            @Override
            public void run() {
                BluetoothSocket socket = null;
                OutputStream out = null;
                try {
                    BluetoothAdapter adapter = getBluetoothAdapter();
                    if (adapter == null) {
                        call.reject("Este teléfono no tiene soporte Bluetooth.");
                        return;
                    }
                    if (!adapter.isEnabled()) {
                        call.reject("El Bluetooth está apagado. Enciéndelo para imprimir.");
                        return;
                    }

                    BluetoothDevice device = adapter.getRemoteDevice(address);
                    if (adapter.isDiscovering()) {
                        adapter.cancelDiscovery();
                    }

                    socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                    socket.connect();
                    out = socket.getOutputStream();

                    int chunkSize = 1024;
                    int offset = 0;
                    while (offset < rawBytes.length) {
                        int len = Math.min(chunkSize, rawBytes.length - offset);
                        out.write(rawBytes, offset, len);
                        out.flush();
                        offset += len;
                        if (offset < rawBytes.length) {
                            Thread.sleep(20);
                        }
                    }

                    // Give portable thermal printer buffer time to finish printing before closing socket
                    Thread.sleep(300);

                    JSObject ret = new JSObject();
                    ret.put("ok", true);
                    ret.put("bytesWritten", rawBytes.length);
                    call.resolve(ret);
                } catch (Exception ex) {
                    call.reject("Error imprimiendo por Bluetooth: " + ex.getMessage());
                } finally {
                    if (out != null) {
                        try {
                            out.close();
                        } catch (Exception ignored) {
                        }
                    }
                    if (socket != null) {
                        try {
                            socket.close();
                        } catch (Exception ignored) {
                        }
                    }
                }
            }
        });
    }
}
