using System;
using System.Collections.Generic;
using System.Data;
using Microsoft.Data.Sqlite;
using System.IO;
using System.Text.Json;
using SQLitePCL;
using WebTichHop.Ultils;

namespace WebTichHop.Services
{
    public class SQLiteHelper
    {
        static SQLiteHelper()
        {
            Batteries_V2.Init();
        }
        private readonly string _dbPath;

        private class Config
        {
            public DatabaseConfig Database { get; set; }
        }

        private class DatabaseConfig
        {
            public string Path { get; set; }
        }

        public SQLiteHelper()
        {
            // Use fixed DB path in Ultils and auto-create if missing
            string baseDir = AppContext.BaseDirectory;
            string relDb = Path.Combine("Ultils", "TempDataFolder", "results.db");
            _dbPath = Path.Combine(baseDir, relDb);
            Console.WriteLine($"[Debug] Using database path: {_dbPath}");
            Init();
            UpdateDatabaseSchema();
        }

        public SQLiteHelper(string dbPath)
        {
            _dbPath = dbPath;
            Init();
            UpdateDatabaseSchema();
        }

        private void Init()
        {
            try
            {
                // If a directory exists at the expected DB file path, remove it so we can create the database file
                if (Directory.Exists(_dbPath))
                    Directory.Delete(_dbPath, recursive: true);

                var folder = Path.GetDirectoryName(_dbPath);
                if (!string.IsNullOrEmpty(folder) && !Directory.Exists(folder))
                    Directory.CreateDirectory(folder);
                using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate;Pooling=false");
                conn.Open();

                // Tạo bảng Tests nếu chưa tồn tại
                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
CREATE TABLE IF NOT EXISTS Tests (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    DeviceName TEXT NOT NULL,
    Barcode TEXT NOT NULL,
    DeviceCode TEXT NOT NULL,
    UpdatedAt INTEGER NOT NULL
);";
                cmd.ExecuteNonQuery();

                // Tạo bảng TestMetrics nếu chưa tồn tại
                cmd.CommandText = @"
CREATE TABLE IF NOT EXISTS TestMetrics (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    TestId INTEGER NOT NULL,
    IndicatorId TEXT NOT NULL,
    IndicatorValue TEXT NOT NULL,
    FOREIGN KEY (TestId) REFERENCES Tests(Id)
);";
                cmd.ExecuteNonQuery();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error initializing database: {ex.Message}");
                throw;
            }
        }

        public int InsertTest(string deviceName, string barcode, string deviceCode, long updatedAt)
        {
            try
            {
                using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
                conn.Open();

                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    INSERT INTO Tests(DeviceName, Barcode, DeviceCode, UpdatedAt)
                    VALUES($d, $b, $c, $u);
                    SELECT last_insert_rowid();
                    ";
                cmd.Parameters.AddWithValue("$d", deviceName);
                cmd.Parameters.AddWithValue("$b", barcode);
                cmd.Parameters.AddWithValue("$c", deviceCode);
                cmd.Parameters.AddWithValue("$u", updatedAt);

                var result = cmd.ExecuteScalar();
                int testId = (int)(long)result;
                return testId;
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public int InsertMetric(int testId, string indicatorId, string indicatorValue)
        {
            try
            {
                using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
                conn.Open();
                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    INSERT INTO TestMetrics(TestId, IndicatorId, IndicatorValue)
                    VALUES($t, $i, $v);
                    SELECT last_insert_rowid();
                    ";
                cmd.Parameters.AddWithValue("$t", testId);
                cmd.Parameters.AddWithValue("$i", indicatorId);
                cmd.Parameters.AddWithValue("$v", indicatorValue);
                var result = cmd.ExecuteScalar();
                int metricId = (int)(long)result;
                return metricId;
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public List<int> GetTestIds(string deviceName, string barcode = null)
        {
            var ids = new List<int>();
            using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT Id FROM Tests 
                WHERE DeviceName = $d" + (barcode != null ? " AND Barcode = $b" : "");
            cmd.Parameters.AddWithValue("$d", deviceName);
            if (barcode != null) cmd.Parameters.AddWithValue("$b", barcode);
            using var r = cmd.ExecuteReader();
            while (r.Read()) ids.Add(r.GetInt32(0));
            return ids;
        }

        public List<string> GetDeviceNames()
        {
            var names = new List<string>();
            using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT DISTINCT DeviceName FROM Tests";
            using var r = cmd.ExecuteReader();
            while (r.Read()) names.Add(r.GetString(0));
            return names;
        }

        public void DeleteOldData()
        {
            try
            {
                // Tính timestamp của 1 tuần trước
                long oneWeekAgo = DateTimeOffset.UtcNow.ToUnixTimeSeconds() - (7 * 24 * 60 * 60);

                using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
                conn.Open();

                // Xóa các bản ghi TestMetrics liên quan đến các Test cũ
                using var cmd1 = conn.CreateCommand();
                cmd1.CommandText = @"
                    DELETE FROM TestMetrics 
                    WHERE TestId IN (
                        SELECT Id FROM Tests 
                        WHERE UpdatedAt < $t
                    )";
                cmd1.Parameters.AddWithValue("$t", oneWeekAgo);
                cmd1.ExecuteNonQuery();

                // Xóa các bản ghi Tests cũ
                using var cmd2 = conn.CreateCommand();
                cmd2.CommandText = @"
                    DELETE FROM Tests 
                    WHERE UpdatedAt < $t";
                cmd2.Parameters.AddWithValue("$t", oneWeekAgo);
                cmd2.ExecuteNonQuery();

                Console.WriteLine($"Deleted data older than one week. Timestamp: {oneWeekAgo}");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error deleting old data: {ex.Message}");
                throw;
            }
        }

        public void UpdateDatabaseSchema()
        {
            using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
            conn.Open();
            using var cmd = conn.CreateCommand();

            // Xóa cột CheckValue từ bảng Tests nếu tồn tại
            cmd.CommandText = "PRAGMA table_info(Tests)";
            var reader = cmd.ExecuteReader();
            bool hasCheckValue = false;
            while (reader.Read())
            {
                if (reader.GetString(1) == "CheckValue")
                {
                    hasCheckValue = true;
                    break;
                }
            }
            reader.Close();

            if (hasCheckValue)
            {
                cmd.CommandText = "ALTER TABLE Tests DROP COLUMN CheckValue";
                cmd.ExecuteNonQuery();
            }

            // Xóa cột Check từ bảng TestMetrics nếu tồn tại
            cmd.CommandText = "PRAGMA table_info(TestMetrics)";
            reader = cmd.ExecuteReader();
            bool hasCheck = false;
            while (reader.Read())
            {
                if (reader.GetString(1) == "Check")
                {
                    hasCheck = true;
                    break;
                }
            }
            reader.Close();

            if (hasCheck)
            {
                cmd.CommandText = "ALTER TABLE TestMetrics DROP COLUMN Check";
                cmd.ExecuteNonQuery();
            }
        }

        public DataTable GetBarcodesByDeviceName(string deviceName)
        {
            var dt = new DataTable();
            dt.Columns.Add("Id", typeof(int));
            dt.Columns.Add("Barcode", typeof(string));
            dt.Columns.Add("DeviceCode", typeof(string));
            dt.Columns.Add("UpdatedAt", typeof(DateTime));

            using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT Id, Barcode, DeviceCode, UpdatedAt
                FROM Tests 
                WHERE DeviceName = $d 
                ORDER BY UpdatedAt DESC";
            cmd.Parameters.AddWithValue("$d", deviceName);
            using var r = cmd.ExecuteReader();
            while (r.Read())
            {
                int id = r.GetInt32(0);
                string barcode = r.GetString(1);
                string deviceCode = r.GetString(2);
                long epoch = r.GetInt64(3);
                DateTime updatedAt = DateTimeOffset.FromUnixTimeSeconds(epoch).ToLocalTime().DateTime;
                Console.WriteLine($"[Debug] Barcode {barcode} UpdatedAt epoch:{epoch}, converted: {updatedAt}");

                dt.Rows.Add(id, barcode, deviceCode, updatedAt);
            }
            return dt;
        }

        public List<TestMetric> GetMetricsByBarcode(string barcode, string deviceName)
        {
            try
            {
                using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
                conn.Open();
                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    SELECT tm.TestId, tm.IndicatorId, tm.IndicatorValue
                    FROM TestMetrics tm
                    WHERE tm.TestId = (
                        SELECT Id
                        FROM Tests
                        WHERE Barcode = $b AND DeviceName = $d
                        ORDER BY datetime(UpdatedAt, 'unixepoch', 'localtime') DESC
                        LIMIT 1
                    )";
                cmd.Parameters.AddWithValue("$b", barcode);
                cmd.Parameters.AddWithValue("$d", deviceName);
                using var reader = cmd.ExecuteReader();
                var metrics = new List<TestMetric>();
                while (reader.Read())
                {
                    metrics.Add(new TestMetric
                    {
                        TestId = Convert.ToInt32(reader["TestId"]),
                        IndicatorId = reader["IndicatorId"].ToString(),
                        IndicatorValue = reader["IndicatorValue"].ToString()
                    });
                }
                return metrics;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error getting metrics: {ex.Message}");
                throw;
            }
        }

        public Dictionary<string, object> GetTestByBarcode(string barcode)
        {
            try
            {
                using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
                conn.Open();
                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
SELECT Id, DeviceName, Barcode, DeviceCode, UpdatedAt
FROM Tests 
WHERE Barcode = $b";
                cmd.Parameters.AddWithValue("$b", barcode);
                using var reader = cmd.ExecuteReader();
                if (reader.Read())
                {
                    return new Dictionary<string, object>
                    {
                        { "Id", reader["Id"] },
                        { "DeviceName", reader["DeviceName"] },
                        { "Barcode", reader["Barcode"] },
                        { "DeviceCode", reader["DeviceCode"] },
                        { "UpdatedAt", reader["UpdatedAt"] }
                    };
                }
                return null;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error getting test by barcode: {ex.Message}");
                throw;
            }
        }

        public Dictionary<string, string> GetMetrics(int testId)
        {
            var dict = new Dictionary<string, string>();
            using var conn = new SqliteConnection($"Data Source={_dbPath};Mode=ReadWriteCreate");
            conn.Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT IndicatorId, IndicatorValue 
                FROM TestMetrics 
                WHERE TestId = $id";
            cmd.Parameters.AddWithValue("$id", testId);
            using var r = cmd.ExecuteReader();
            while (r.Read())
            {
                dict[r.GetString(0)] = r.GetString(1);
            }
            return dict;
        }
    }
}