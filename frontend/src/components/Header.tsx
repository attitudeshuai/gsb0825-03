import {
  Flex,
  Avatar,
  HStack,
  Text,
  IconButton,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  useColorModeValue,
  Badge,
  Box,
  Button,
  useToast,
} from '@chakra-ui/react'
import { FiMenu, FiUser, FiSettings, FiLogOut, FiBell } from 'react-icons/fi'
import { useAuthStore } from '../store/authStore'
import { useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { notificationAPI } from '../services/api'

interface HeaderProps {
  onOpen: () => void
}

export default function Header({ onOpen }: HeaderProps) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const toast = useToast()
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifications, setNotifications] = useState<any[]>([])

  const fetchUnreadCount = async () => {
    try {
      const res = await notificationAPI.unreadCount()
      setUnreadCount(res.data.count)
    } catch (error) {
      // silently fail
    }
  }

  const fetchNotifications = async () => {
    try {
      const res = await notificationAPI.list({ pageSize: 10 })
      setNotifications(res.data.items || [])
    } catch (error) {
      // silently fail
    }
  }

  useEffect(() => {
    fetchUnreadCount()
    fetchNotifications()
    const interval = setInterval(fetchUnreadCount, 60000)
    return () => clearInterval(interval)
  }, [])

  const handleMenuOpen = () => {
    fetchNotifications()
    fetchUnreadCount()
  }

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead()
      setUnreadCount(0)
      fetchNotifications()
      toast({ title: '全部已读', status: 'success', duration: 1500 })
    } catch (error) {
      toast({ title: '操作失败', status: 'error', duration: 1500 })
    }
  }

  const handleMarkRead = async (id: number) => {
    try {
      await notificationAPI.markRead(id)
      setUnreadCount((c) => Math.max(0, c - 1))
      fetchNotifications()
    } catch (error) {
      // silently fail
    }
  }

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)
    if (minutes < 1) return '刚刚'
    if (minutes < 60) return `${minutes}分钟前`
    if (hours < 24) return `${hours}小时前`
    if (days < 7) return `${days}天前`
    return date.toLocaleDateString('zh-CN')
  }

  const typeColorMap: any = {
    maintenance_due: 'orange',
    maintenance_overdue: 'red',
    repair_overdue: 'red',
    system: 'blue',
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <Flex
      ml={{ base: 0, md: 60 }}
      px={{ base: 4, md: 4 }}
      height="20"
      alignItems="center"
      bg={useColorModeValue('white', 'gray.900')}
      borderBottomWidth="1px"
      borderBottomColor={useColorModeValue('gray.200', 'gray.700')}
      justifyContent={{ base: 'space-between', md: 'flex-end' }}
    >
      <IconButton
        display={{ base: 'flex', md: 'none' }}
        onClick={onOpen}
        variant="outline"
        aria-label="open menu"
        icon={<FiMenu />}
      />

      <Text
        display={{ base: 'flex', md: 'none' }}
        fontSize="2xl"
        fontFamily="monospace"
        fontWeight="bold"
        color="brand.500"
      >
        维保系统
      </Text>

      <HStack spacing={{ base: '0', md: '6' }}>
        <Menu onOpen={handleMenuOpen}>
          <MenuButton
            as={IconButton}
            aria-label="通知"
            icon={
              <Box position="relative">
                <FiBell size={20} />
                {unreadCount > 0 && (
                  <Badge
                    position="absolute"
                    top="-8px"
                    right="-8px"
                    colorScheme="red"
                    borderRadius="full"
                    fontSize="10px"
                    minW="18px"
                    h="18px"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Badge>
                )}
              </Box>
            }
            variant="ghost"
            size="md"
          />
          <MenuList
            bg={useColorModeValue('white', 'gray.900')}
            borderColor={useColorModeValue('gray.200', 'gray.700')}
            minW="360px"
            maxH="480px"
            overflowY="auto"
          >
            <Flex justify="space-between" align="center" px={3} py={2}>
              <Text fontWeight="bold" fontSize="sm">通知消息</Text>
              {unreadCount > 0 && (
                <Button size="xs" variant="ghost" colorScheme="brand" onClick={handleMarkAllRead}>
                  全部已读
                </Button>
              )}
            </Flex>
            <MenuDivider />
            {notifications.length === 0 ? (
              <Box px={3} py={6} textAlign="center">
                <Text color="gray.500" fontSize="sm">暂无通知</Text>
              </Box>
            ) : (
              notifications.map((n: any) => (
                <MenuItem
                  key={n.id}
                  onClick={() => !n.isRead && handleMarkRead(n.id)}
                  bg={n.isRead ? 'transparent' : useColorModeValue('blue.50', 'blue.900')}
                  _hover={{ bg: useColorModeValue('gray.100', 'gray.700') }}
                  flexDirection="column"
                  alignItems="flex-start"
                  py={2}
                >
                  <Flex width="100%" justify="space-between" align="center">
                    <HStack spacing={2}>
                      <Badge colorScheme={typeColorMap[n.type] || 'gray'} fontSize="10px">
                        {n.type === 'maintenance_due' ? '即将到期' :
                         n.type === 'maintenance_overdue' ? '已逾期' :
                         n.type === 'repair_overdue' ? '报修逾期' : '系统'}
                      </Badge>
                      <Text fontWeight={n.isRead ? 'normal' : 'bold'} fontSize="sm">
                        {n.title}
                      </Text>
                    </HStack>
                    <Text fontSize="xs" color="gray.500" whiteSpace="nowrap">
                      {formatTime(n.createdAt)}
                    </Text>
                  </Flex>
                  <Text fontSize="xs" color="gray.600" mt={1} noOfLines={2}>
                    {n.content}
                  </Text>
                </MenuItem>
              ))
            )}
          </MenuList>
        </Menu>

        <Flex alignItems={'center'}>
          <Menu>
            <MenuButton
              py={2}
              transition="all 0.3s"
              _focus={{ boxShadow: 'none' }}
            >
              <HStack>
                <Avatar
                  size={'sm'}
                  bg="brand.500"
                />
                <Flex display={{ base: 'none', md: 'flex' }}>
                  <Text ml={2} fontWeight="bold">
                    {user?.name}
                  </Text>
                </Flex>
              </HStack>
            </MenuButton>
            <MenuList
              bg={useColorModeValue('white', 'gray.900')}
              borderColor={useColorModeValue('gray.200', 'gray.700')}
            >
              <MenuItem icon={<FiUser />}>
                {user?.username} ({user?.role === 'admin' ? '管理员' : user?.role === 'technician' ? '技术员' : '普通用户'})
              </MenuItem>
              <MenuDivider />
              <MenuItem icon={<FiSettings />}>个人设置</MenuItem>
              <MenuDivider />
              <MenuItem icon={<FiLogOut />} onClick={handleLogout}>
                退出登录
              </MenuItem>
            </MenuList>
          </Menu>
        </Flex>
      </HStack>
    </Flex>
  )
}
