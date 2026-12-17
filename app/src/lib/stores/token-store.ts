import * as keytar from 'keytar'

function serviceName(key: string) {
  return __RELEASE_CHANNEL__ === 'preview' || __RELEASE_CHANNEL__ === 'custom'
    ? `Desktop Plus Preview: ${key}`
    : key
}

function setItem(key: string, login: string, value: string) {
  return keytar.setPassword(serviceName(key), login, value)
}

function getItem(key: string, login: string) {
  return keytar.getPassword(serviceName(key), login)
}

function deleteItem(key: string, login: string) {
  return keytar.deletePassword(serviceName(key), login)
}

export const TokenStore = {
  setItem,
  getItem,
  deleteItem,
}
