import {Image, Skeleton, Tag} from 'antd'
import {useEffect, useState} from 'react'
import {workspaceApi} from '../api/workspace'
import {useYaoguangPageI18n} from '../i18n/tianshuI18n'

const ASSET_IMAGE_FALLBACK = {
  'zh-CN': {
    defaultAlt: '多模态知识图片',
    previewUnavailable: '图片暂不可预览',
  },
  'en-US': {
    defaultAlt: 'Multimodal knowledge image',
    previewUnavailable: 'Image preview unavailable',
  },
} as const

export interface AuthAssetImageProps {
  readonly kbId: string
  readonly assetId: string
  readonly alt?: string
  readonly width?: number
  readonly height?: number
}

interface AssetLoadState {
  readonly key: string
  readonly objectUrl: string | null
  readonly failed: boolean
}

/**
 * Fetches permission-protected multimodal image assets through Yaoguang's authenticated
 * Bearer transport and renders an Ant Design previewable thumbnail with lightbox zoom.
 */
export const AuthAssetImage = ({
  kbId,
  assetId,
  alt,
  width = 140,
  height = 96,
}: AuthAssetImageProps) => {
  const {t} = useYaoguangPageI18n('common', ASSET_IMAGE_FALLBACK)
  const resolvedAlt = alt ?? t('defaultAlt')
  const assetKey = `${kbId}:${assetId}`
  const [state, setState] = useState<AssetLoadState>({
    key: '',
    objectUrl: null,
    failed: false,
  })

  useEffect(() => {
    const controller = new AbortController()
    let createdUrl: string | null = null

    workspaceApi
      .fetchAssetBlob(kbId, assetId, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return
        createdUrl = URL.createObjectURL(blob)
        setState({key: assetKey, objectUrl: createdUrl, failed: false})
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({key: assetKey, objectUrl: null, failed: true})
        }
      })

    return () => {
      controller.abort()
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [kbId, assetId, assetKey])

  if (state.key === assetKey && state.failed) {
    return <Tag color="default">{t('previewUnavailable')}</Tag>
  }

  if (state.key !== assetKey || !state.objectUrl) {
    return <Skeleton.Image active style={{width, height}} />
  }

  return (
    <Image
      src={state.objectUrl}
      alt={resolvedAlt}
      width={width}
      height={height}
      style={{
        objectFit: 'cover',
        borderRadius: 6,
        border: '1px solid rgba(0, 0, 0, 0.08)',
      }}
    />
  )
}
