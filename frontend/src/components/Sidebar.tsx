import {
  Box,
  CloseButton,
  Flex,
  Icon,
  useColorModeValue,
  Text,
  BoxProps,
} from '@chakra-ui/react'
import { FiHome, FiBox, FiCalendar, FiAlertTriangle, FiUsers } from 'react-icons/fi'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

interface SidebarProps extends BoxProps {
  onClose: () => void
}

const LinkItems = [
  { name: '首页', icon: FiHome, path: '/' },
  { name: '设备台账', icon: FiBox, path: '/equipment' },
  { name: '保养计划', icon: FiCalendar, path: '/maintenance' },
  { name: '故障报修', icon: FiAlertTriangle, path: '/repair' },
  { name: '用户管理', icon: FiUsers, path: '/users', adminOnly: true },
]

export default function Sidebar({ onClose, ...rest }: SidebarProps) {
  const location = useLocation()
  const { user } = useAuthStore()

  const filteredItems = LinkItems.filter(
    (item) => !item.adminOnly || user?.role === 'admin'
  )

  return (
    <Box
      transition="3s ease"
      bg={useColorModeValue('white', 'gray.900')}
      borderRight="1px"
      borderRightColor={useColorModeValue('gray.200', 'gray.700')}
      w={{ base: 'full', md: 60 }}
      pos="fixed"
      h="full"
      {...rest}
    >
      <Flex h="20" alignItems="center" mx="8" justifyContent="space-between">
        <Text fontSize="2xl" fontFamily="monospace" fontWeight="bold" color="brand.500">
          维保系统
        </Text>
        <CloseButton display={{ base: 'flex', md: 'none' }} onClick={onClose} />
      </Flex>
      {filteredItems.map((link) => (
        <NavLink
          key={link.name}
          to={link.path}
          style={{ textDecoration: 'none' }}
          onClick={onClose}
        >
          <Flex
            align="center"
            p="4"
            mx="4"
            borderRadius="lg"
            role="group"
            cursor="pointer"
            bg={
              location.pathname === link.path
                ? 'brand.500'
                : 'transparent'
            }
            color={
              location.pathname === link.path ? 'white' : 'inherit'
            }
            _hover={{
              bg:
                location.pathname === link.path
                  ? 'brand.500'
                  : 'brand.50',
              color:
                location.pathname === link.path ? 'white' : 'brand.500',
            }}
          >
            <Icon
              mr="4"
              fontSize="16"
              as={link.icon}
            />
            {link.name}
          </Flex>
        </NavLink>
      ))}
    </Box>
  )
}
