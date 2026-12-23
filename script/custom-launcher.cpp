// Stable entry point for shortcuts and protocol callbacks. Never run a command
// from a pointer file: it can select only app-<major>.<minor>.<patch>.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <string>

static std::wstring root;

static std::wstring version(const wchar_t* file) {
  HANDLE h = CreateFileW((root + file).c_str(), GENERIC_READ,
    FILE_SHARE_READ | FILE_SHARE_DELETE, nullptr, OPEN_EXISTING, 0, nullptr);
  if (h == INVALID_HANDLE_VALUE) return {};
  char bytes[64];
  DWORD n = 0;
  BOOL ok = ReadFile(h, bytes, sizeof bytes, &n, nullptr);
  CloseHandle(h);
  if (!ok || n == sizeof bytes) return {};
  unsigned dots = 0, digits = 0;
  for (DWORD i = 0; i < n; ++i) {
    if (bytes[i] >= '0' && bytes[i] <= '9') ++digits;
    else if (bytes[i] == '.' && digits) { ++dots; digits = 0; }
    else return {};
  }
  if (dots != 2 || !digits) return {};
  return std::wstring(bytes, bytes + n);
}

static HANDLE start(const std::wstring& v, const wchar_t* args) {
  if (v.empty()) return nullptr;
  auto folder = root + L"app-" + v;
  DWORD attributes = GetFileAttributesW(folder.c_str());
  if (attributes == INVALID_FILE_ATTRIBUTES || (attributes & FILE_ATTRIBUTE_REPARSE_POINT))
    return nullptr;
  auto exe = folder + L"\\DesktopPlusCustom.exe";
  auto cmd = L"\"" + exe + L"\" " + args;
  STARTUPINFOW si{};
  si.cb = sizeof si;
  PROCESS_INFORMATION pi{};
  if (!CreateProcessW(exe.c_str(), cmd.data(), nullptr, nullptr, FALSE,
                      0, nullptr, nullptr, &si, &pi)) return nullptr;
  CloseHandle(pi.hThread);
  return pi.hProcess;
}

int WINAPI wWinMain(HINSTANCE, HINSTANCE, LPWSTR args, int) {
  wchar_t path[32768];
  DWORD n = GetModuleFileNameW(nullptr, path, ARRAYSIZE(path));
  if (!n || n >= ARRAYSIZE(path)) return 1;
  root.assign(path, n);
  root.resize(root.find_last_of(L'\\') + 1);

  auto pending = version(L"pending");
  if (!pending.empty()) {
    // Only the first launcher supervises the trial. Concurrent invocations
    // still forward their arguments through Electron's single-instance lock.
    HANDLE guard = CreateFileW((root + L"trial.lock").c_str(), GENERIC_WRITE, 0,
      nullptr, CREATE_ALWAYS, FILE_FLAG_DELETE_ON_CLOSE, nullptr);
    HANDLE child = start(pending, args);
    if (guard == INVALID_HANDLE_VALUE) {
      if (child) CloseHandle(child);
      return child ? 0 : 1;
    }
    if (child) {
      // The main window acknowledges readiness by renaming pending to current.
      for (int i = 0; i < 300; i++) {
        if (WaitForSingleObject(child, 200) != WAIT_TIMEOUT) break;
        if (version(L"pending") != pending) break;
      }
      DWORD state = WaitForSingleObject(child, 0);
      CloseHandle(child);
      if (version(L"pending") != pending || state == WAIT_TIMEOUT) {
        CloseHandle(guard);
        return 0;
      }
    }
    // Missing executable or exit before the renderer was ready.
    MoveFileExW((root + L"pending").c_str(), (root + L"failed").c_str(),
                MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH);
    CloseHandle(guard);
  }
  HANDLE child = start(version(L"current"), args);
  if (!child) return 1;
  CloseHandle(child);
  return 0;
}
