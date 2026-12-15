import {Image, Skeleton, Tag} from 'antd'
import {useEffect, useState} from 'react'
import {workspaceApi} from '../api/workspace'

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
  alt = '多模态知识图片',
  width = 140,
  height = 96,
}: AuthAssetImageProps) => {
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
    return <Tag color="default">图片暂不可预览</Tag>
  }

  if (state.key !== assetKey || !state.objectUrl) {
    return <Skeleton.Image active style={{width, height}} />
  }

  return (
    <Image
      src={state.objectUrl}
      alt={alt}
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
