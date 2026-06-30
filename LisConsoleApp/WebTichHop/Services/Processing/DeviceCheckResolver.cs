using WebTichHop.Ultils;

namespace WebTichHop.Services.Processing
{
    public static class DeviceCheckResolver
    {
        public static bool TryRefresh(string deviceName, ref bool checkValue, Custom_Logger logger, string tag)
        {
            if (string.IsNullOrWhiteSpace(deviceName)) return false;
            try
            {
                var keys = DictionaryPublic.dicti.GetKeysByValue("namedevice", deviceName);
                if (keys == null || !keys.Any()) return false;

                string key = keys.FirstOrDefault(k => DictionaryPublic.dicti.CheckKey("tcp", k))
                    ?? keys.FirstOrDefault(k => DictionaryPublic.dicti.CheckKey("serial", k));
                if (string.IsNullOrEmpty(key)) return false;

                bool checkResolved = false;
                bool hasValue = false;

                if (DictionaryPublic.dicti.CheckKey("tcp", key))
                {
                    if (DictionaryPublic.dicti.ReturnValue(key, "check") is bool tcpCheck)
                    {
                        checkResolved = tcpCheck;
                        hasValue = true;
                    }
                }
                else if (DictionaryPublic.dicti.CheckKey("serial", key))
                {
                    if (DictionaryPublic.dicti.ReturnValue(key, "check") is bool serialCheck)
                    {
                        checkResolved = serialCheck;
                        hasValue = true;
                    }
                }

                if (hasValue)
                {
                    checkValue = checkResolved;
                    logger.LogSystem("info", tag + $"Refreshed check flag using device lookup {deviceName} -> {key}, check={checkValue}");
                    return true;
                }
            }
            catch (Exception ex)
            {
                logger.LogSystem("error", tag + $"DeviceCheckResolver error for {deviceName}: {ex.Message}");
            }
            return false;
        }
    }
}
