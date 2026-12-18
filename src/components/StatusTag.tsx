import { Tag } from 'antd'
import { useYaoguangPageI18n } from '../i18n/tianshuI18n'

const STATUS_TAG_FALLBACK = {
  'zh-CN': {
    partialApplied: '{status}（部分生效）',
    unsupportedStatus: '不支持的状态',
  },
  'en-US': {
    partialApplied: '{status} (Partially Applied)',
    unsupportedStatus: 'Unsupported status',
  },
} as const

const success = new Set(['SUCCESS', 'SUCCEEDED', 'READY', 'ACTIVE', 'CONSISTENT', 'APPLIED'])
const danger = new Set(['FAILED', 'TIMEOUT', 'UNKNOWN', 'NOT_READY', 'INCONSISTENT', 'REJECTED'])
const processing = new Set(['PENDING', 'RUNNING', 'PUBLISHING', 'APPLYING', 'RETRYING'])

export const isSuccessfulStatus = (status: string, partialApplied = false): boolean =>
  !partialApplied && success.has(status.toUpperCase())

export const StatusTag = ({
  status,
  partialApplied = false,
}: {
  status: string
  partialApplied?: boolean
}) => {
  const { t } = useYaoguangPageI18n('common', STATUS_TAG_FALLBACK)
  const normalized = status.toUpperCase()
  const color = partialApplied
    ? 'error'
    : success.has(normalized)
      ? 'success'
      : danger.has(normalized)
        ? 'error'
        : processing.has(normalized)
          ? 'processing'
          : 'default'
  return (
    <Tag color={color}>
      {partialApplied ? t('partialApplied', { status }) : status || t('unsupportedStatus')}
    </Tag>
  )
}
