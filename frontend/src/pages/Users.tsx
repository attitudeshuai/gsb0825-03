import {
  Box,
  Button,
  Flex,
  Heading,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  SimpleGrid,
  Text,
  useDisclosure,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  HStack,
  IconButton,
  Switch,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
} from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { FiSearch, FiPlus, FiEdit, FiTrash2 } from 'react-icons/fi'
import { userAPI } from '../services/api'

const roleMap: any = {
  admin: { label: '管理员', color: 'purple' },
  user: { label: '普通用户', color: 'gray' },
  technician: { label: '技术员', color: 'blue' },
}

export default function Users() {
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [keyword, setKeyword] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [selectedUser, setSelectedUser] = useState<any>(null)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure()
  const cancelRef = useRef<any>()
  const toast = useToast()
  const { isOpen, onOpen, onClose } = useDisclosure()

  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    role: 'user',
    phone: '',
    email: '',
    isActive: true,
  })

  useEffect(() => {
    loadUsers()
  }, [page, keyword, role])

  const loadUsers = async () => {
    try {
      const response = await userAPI.list({
        page,
        pageSize: 10,
        keyword,
        role,
      })
      setUsers(response.data.items)
      setTotal(response.data.total)
    } catch (error) {
      toast({
        title: '加载失败',
        status: 'error',
        duration: 2000,
      })
    }
  }

  const handleSubmit = async () => {
    try {
      if (selectedUser) {
        const updateData = { ...formData }
        if (!updateData.password) {
          delete (updateData as any).password
        }
        await userAPI.update(selectedUser.id, updateData)
        toast({ title: '更新成功', status: 'success', duration: 2000 })
      } else {
        await userAPI.create(formData)
        toast({ title: '创建成功', status: 'success', duration: 2000 })
      }
      onClose()
      loadUsers()
    } catch (error: any) {
      toast({
        title: selectedUser ? '更新失败' : '创建失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleEdit = (user: any) => {
    setSelectedUser(user)
    setFormData({
      username: user.username,
      password: '',
      name: user.name,
      role: user.role,
      phone: user.phone || '',
      email: user.email || '',
      isActive: user.isActive,
    })
    onOpen()
  }

  const handleDelete = (id: number) => {
    setDeleteId(id)
    onDeleteOpen()
  }

  const confirmDelete = async () => {
    if (deleteId === null) return
    try {
      await userAPI.delete(deleteId)
      toast({ title: '删除成功', status: 'success', duration: 2000 })
      onDeleteClose()
      loadUsers()
    } catch (error) {
      toast({ title: '删除失败', status: 'error', duration: 2000 })
      onDeleteClose()
    }
  }

  const handleAdd = () => {
    setSelectedUser(null)
    setFormData({
      username: '',
      password: '',
      name: '',
      role: 'user',
      phone: '',
      email: '',
      isActive: true,
    })
    onOpen()
  }

  return (
    <Box pt={{ base: '130px', md: '80px', xl: '80px' }}>
      <Flex justify="space-between" align="center" mb={6}>
        <Heading size="lg">用户管理</Heading>
        <Button
          leftIcon={<FiPlus />}
          colorScheme="brand"
          onClick={handleAdd}
        >
          新增用户
        </Button>
      </Flex>

      <Flex mb={6} gap={4}>
        <InputGroup maxW="300px">
          <InputLeftElement pointerEvents="none">
            <FiSearch color="gray.300" />
          </InputLeftElement>
          <Input
            placeholder="搜索用户名/姓名"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </InputGroup>
        <Select
          maxW="200px"
          placeholder="角色"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="admin">管理员</option>
          <option value="user">普通用户</option>
          <option value="technician">技术员</option>
        </Select>
      </Flex>

      <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
        <Table variant="simple">
          <Thead bg="gray.50">
            <Tr>
              <Th>用户名</Th>
              <Th>姓名</Th>
              <Th>角色</Th>
              <Th>手机号</Th>
              <Th>邮箱</Th>
              <Th>状态</Th>
              <Th>操作</Th>
            </Tr>
          </Thead>
          <Tbody>
            {users.map((user) => (
              <Tr key={user.id}>
                <Td fontWeight="medium">{user.username}</Td>
                <Td>{user.name || '-'}</Td>
                <Td>
                  <Badge colorScheme={roleMap[user.role]?.color || 'gray'}>
                    {roleMap[user.role]?.label || user.role}
                  </Badge>
                </Td>
                <Td>{user.phone || '-'}</Td>
                <Td>{user.email || '-'}</Td>
                <Td>
                  <Badge colorScheme={user.isActive ? 'green' : 'red'}>
                    {user.isActive ? '启用' : '禁用'}
                  </Badge>
                </Td>
                <Td>
                  <HStack spacing={2}>
                    <IconButton
                      icon={<FiEdit />}
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(user)}
                      aria-label="编辑"
                    />
                    <IconButton
                      icon={<FiTrash2 />}
                      size="sm"
                      variant="ghost"
                      colorScheme="red"
                      onClick={() => handleDelete(user.id)}
                      aria-label="删除"
                    />
                  </HStack>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
        <Flex justify="space-between" p={4} align="center">
          <Text color="gray.500">共 {total} 条记录</Text>
          <HStack>
            <Button
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              isDisabled={page === 1}
            >
              上一页
            </Button>
            <Text>第 {page} 页</Text>
            <Button
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              isDisabled={users.length < 10}
            >
              下一页
            </Button>
          </HStack>
        </Flex>
      </Box>

      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {selectedUser ? '编辑用户' : '新增用户'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <SimpleGrid columns={2} spacing={4}>
              <FormControl>
                <FormLabel>用户名</FormLabel>
                <Input
                  value={formData.username}
                  onChange={(e) =>
                    setFormData({ ...formData, username: e.target.value })
                  }
                  isDisabled={!!selectedUser}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{selectedUser ? '新密码（留空不修改）' : '密码'}</FormLabel>
                <Input
                  type="password"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>姓名</FormLabel>
                <Input
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>角色</FormLabel>
                <Select
                  value={formData.role}
                  onChange={(e) =>
                    setFormData({ ...formData, role: e.target.value })
                  }
                >
                  <option value="admin">管理员</option>
                  <option value="user">普通用户</option>
                  <option value="technician">技术员</option>
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel>手机号</FormLabel>
                <Input
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>邮箱</FormLabel>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                />
              </FormControl>
              <FormControl display="flex" alignItems="center">
                <FormLabel mb="0">启用状态</FormLabel>
                <Switch
                  isChecked={formData.isActive}
                  onChange={(e) =>
                    setFormData({ ...formData, isActive: e.target.checked })
                  }
                />
              </FormControl>
            </SimpleGrid>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              取消
            </Button>
            <Button colorScheme="brand" onClick={handleSubmit}>
              {selectedUser ? '保存' : '创建'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              删除确认
            </AlertDialogHeader>
            <AlertDialogBody>
              确定要删除此用户吗？此操作不可撤销。
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                取消
              </Button>
              <Button colorScheme="red" onClick={confirmDelete} ml={3}>
                确认删除
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  )
}
