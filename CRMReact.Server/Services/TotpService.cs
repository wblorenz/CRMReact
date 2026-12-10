using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace CRMReact.Server.Services
{
    public interface ITotpService
    {
        string GenerateSecretKey(int byteLength = 20);
        string FormatManualKey(string base32Secret);
        string BuildOtpAuthUri(string issuer, string accountName, string base32Secret);
        string ComputeCode(string base32Secret, DateTimeOffset? utcNow = null);
        bool VerifyCode(string base32Secret, string code, out long matchedTimeStep, DateTimeOffset? utcNow = null, int allowedDriftSteps = 1);
        IReadOnlyList<string> GenerateRecoveryCodes(int count = 8);
        string HashRecoveryCode(string code);
        bool VerifyRecoveryCode(string storedHash, string providedCode);
    }

    public class TotpService : ITotpService
    {
        private const string Base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        private const string RecoveryAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguity-free characters
        private const int TimeStepSeconds = 30;
        private const int Digits = 6;

        public string GenerateSecretKey(int byteLength = 20)
        {
            var bytes = RandomNumberGenerator.GetBytes(byteLength);
            return Base32Encode(bytes);
        }

        public string FormatManualKey(string base32Secret)
        {
            var clean = NormalizeBase32(base32Secret);
            var sb = new StringBuilder();
            for (int i = 0; i < clean.Length; i++)
            {
                if (i > 0 && i % 4 == 0) sb.Append(' ');
                sb.Append(clean[i]);
            }
            return sb.ToString();
        }

        public string BuildOtpAuthUri(string issuer, string accountName, string base32Secret)
        {
            var encodedIssuer = Uri.EscapeDataString(issuer);
            var encodedAccount = Uri.EscapeDataString(accountName);
            var cleanSecret = NormalizeBase32(base32Secret);
            return $"otpauth://totp/{encodedIssuer}:{encodedAccount}?secret={cleanSecret}&issuer={encodedIssuer}&algorithm=SHA1&digits={Digits}&period={TimeStepSeconds}";
        }

        public string ComputeCode(string base32Secret, DateTimeOffset? utcNow = null)
        {
            var timestamp = utcNow ?? DateTimeOffset.UtcNow;
            var timeStep = timestamp.ToUnixTimeSeconds() / TimeStepSeconds;
            var keyBytes = Base32Decode(base32Secret);
            return ComputeCodeForStep(keyBytes, timeStep);
        }

        public bool VerifyCode(string base32Secret, string code, out long matchedTimeStep, DateTimeOffset? utcNow = null, int allowedDriftSteps = 1)
        {
            matchedTimeStep = -1;
            if (string.IsNullOrWhiteSpace(base32Secret) || string.IsNullOrWhiteSpace(code))
            {
                return false;
            }

            var normalizedCode = new string(code.Where(char.IsDigit).ToArray());
            if (normalizedCode.Length != Digits)
            {
                return false;
            }

            byte[] keyBytes;
            try
            {
                keyBytes = Base32Decode(base32Secret);
            }
            catch (FormatException)
            {
                return false;
            }

            var timestamp = utcNow ?? DateTimeOffset.UtcNow;
            var currentStep = timestamp.ToUnixTimeSeconds() / TimeStepSeconds;
            var providedBytes = Encoding.ASCII.GetBytes(normalizedCode);

            for (int drift = -allowedDriftSteps; drift <= allowedDriftSteps; drift++)
            {
                var step = currentStep + drift;
                if (step < 0) continue;
                var expected = ComputeCodeForStep(keyBytes, step);
                var expectedBytes = Encoding.ASCII.GetBytes(expected);
                if (CryptographicOperations.FixedTimeEquals(providedBytes, expectedBytes))
                {
                    matchedTimeStep = step;
                    return true;
                }
            }

            return false;
        }

        public IReadOnlyList<string> GenerateRecoveryCodes(int count = 8)
        {
            var codes = new List<string>(count);
            for (int i = 0; i < count; i++)
            {
                var chars = new char[9];
                for (int j = 0; j < 9; j++)
                {
                    if (j == 4)
                    {
                        chars[j] = '-';
                    }
                    else
                    {
                        chars[j] = RecoveryAlphabet[RandomNumberGenerator.GetInt32(RecoveryAlphabet.Length)];
                    }
                }
                codes.Add(new string(chars));
            }
            return codes;
        }

        public string HashRecoveryCode(string code)
        {
            var normalized = NormalizeRecoveryCode(code);
            var salt = RandomNumberGenerator.GetBytes(16);
            var hash = Rfc2898DeriveBytes.Pbkdf2(
                Encoding.UTF8.GetBytes(normalized),
                salt,
                iterations: 100_000,
                HashAlgorithmName.SHA256,
                outputLength: 32);
            return $"{Convert.ToBase64String(salt)}:{Convert.ToBase64String(hash)}";
        }

        public bool VerifyRecoveryCode(string storedHash, string providedCode)
        {
            if (string.IsNullOrWhiteSpace(storedHash) || string.IsNullOrWhiteSpace(providedCode))
            {
                return false;
            }

            var parts = storedHash.Split(':');
            if (parts.Length != 2) return false;

            try
            {
                var salt = Convert.FromBase64String(parts[0]);
                var expectedHash = Convert.FromBase64String(parts[1]);
                var normalized = NormalizeRecoveryCode(providedCode);
                var actualHash = Rfc2898DeriveBytes.Pbkdf2(
                    Encoding.UTF8.GetBytes(normalized),
                    salt,
                    iterations: 100_000,
                    HashAlgorithmName.SHA256,
                    outputLength: expectedHash.Length);
                return CryptographicOperations.FixedTimeEquals(actualHash, expectedHash);
            }
            catch (FormatException)
            {
                return false;
            }
        }

        private static string ComputeCodeForStep(byte[] keyBytes, long timeStep)
        {
            Span<byte> counter = stackalloc byte[8];
            BinaryPrimitives.WriteInt64BigEndian(counter, timeStep);

            Span<byte> hash = stackalloc byte[20];
            HMACSHA1.HashData(keyBytes, counter, hash);

            int offset = hash[19] & 0x0F;
            int binaryCode =
                ((hash[offset] & 0x7F) << 24) |
                ((hash[offset + 1] & 0xFF) << 16) |
                ((hash[offset + 2] & 0xFF) << 8) |
                (hash[offset + 3] & 0xFF);

            int otp = binaryCode % 1_000_000;
            return otp.ToString("D6");
        }

        private static string NormalizeRecoveryCode(string code) =>
            new string(code.Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());

        private static string NormalizeBase32(string input) =>
            new string(input.Where(c => !char.IsWhiteSpace(c) && c != '=' && c != '-').Select(char.ToUpperInvariant).ToArray());

        public static string Base32Encode(byte[] data)
        {
            if (data.Length == 0) return string.Empty;

            var output = new StringBuilder((data.Length * 8 + 4) / 5);
            int buffer = data[0];
            int next = 1;
            int bitsLeft = 8;

            while (bitsLeft > 0 || next < data.Length)
            {
                if (bitsLeft < 5)
                {
                    if (next < data.Length)
                    {
                        buffer = (buffer << 8) | (data[next++] & 0xFF);
                        bitsLeft += 8;
                    }
                    else
                    {
                        int pad = 5 - bitsLeft;
                        buffer <<= pad;
                        bitsLeft += pad;
                    }
                }

                int index = (buffer >> (bitsLeft - 5)) & 0x1F;
                bitsLeft -= 5;
                output.Append(Base32Alphabet[index]);
            }

            return output.ToString();
        }

        public static byte[] Base32Decode(string base32)
        {
            var clean = NormalizeBase32(base32);
            if (clean.Length == 0) return Array.Empty<byte>();

            var output = new List<byte>(clean.Length * 5 / 8);
            int buffer = 0;
            int bitsLeft = 0;

            foreach (char c in clean)
            {
                int val = Base32Alphabet.IndexOf(c);
                if (val < 0)
                {
                    throw new FormatException($"Invalid Base32 character: '{c}'");
                }

                buffer = (buffer << 5) | val;
                bitsLeft += 5;

                if (bitsLeft >= 8)
                {
                    output.Add((byte)((buffer >> (bitsLeft - 8)) & 0xFF));
                    bitsLeft -= 8;
                }
            }

            return output.ToArray();
        }
    }
}
