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
  Textarea,
  HStack,
  IconButton,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
} from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiCheck, FiUser, FiPlay, FiXCircle } from 'react-icons/fi'
import { repairAPI, equipmentAPI, userAPI } from '../services/api'

const statusMap: any = {
  pending: { label: '待派单', color: 'orange' },
  assigned: { label: '已派单', color: 'blue' },
  in_progress: { label: '维修中', color: 'cyan' },
  completed: { label: '已完成', color: 'green' },
  cancelled: { label: '已取消', color: 'gray' },
}

const urgencyMap: any = {
  low: { label: '低', color: 'gray' },
  medium: { label: '中', color: 'blue' },
  high: { label: '高', color: 'orange' },
  critical: { label: '紧急', color: 'red' },
}

export default function Repair() {
  const [repairs, setRepairs] = useState<any[]>([])
  const [equipments, setEquipments] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selectedRepair, setSelectedRepair] = useState<any>(null)
  const [completeModalOpen, setCompleteModalOpen] = useState(false)
  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [completeData, setCompleteData] = useState({ solution: '', cost: '' })
  const [cancelReason, setCancelReason] = useState('')
  const [selectedAssignee, setSelectedAssignee] = useState('')
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure()
  const cancelRef = useRef<any>()
  const toast = useToast()
  const { isOpen, onOpen, onClose } = useDisclosure()

  const [formData, setFormData] = useState({
    title: '',
    equipmentId: '',
    urgency: 'medium',
    description: '',
  })

  useEffect(() => {
    loadRepairs()
    loadEquipments()
    loadUsers()
  }, [page, keyword, status])

  const loadRepairs = async () => {
    try {
      const response = await repairAPI.list({
        page,
        pageSize: 10,
        keyword,
        status,
      })
      setRepairs(response.data.items)
      setTotal(response.data.total)
    } catch (error) {
      toast({
        title: '加载失败',
        status: 'error',
        duration: 2000,
      })
    }
  }

  const loadEquipments = async () => {
    try {
      const response = await equipmentAPI.list({ pageSize: 100 })
      setEquipments(response.data.items)
    } catch (error) {
      console.error('加载设备列表失败', error)
    }
  }

  const loadUsers = async () => {
    try {
      const response = await userAPI.list({ pageSize: 100 })
      setUsers(response.data.items)
    } catch (error) {
      console.error('加载用户列表失败', error)
    }
  }

  const handleSubmit = async () => {
    try {
      if (selectedRepair) {
        await repairAPI.update(selectedRepair.id, formData)
        toast({ title: '更新成功', status: 'success', duration: 2000 })
      } else {
        await repairAPI.create(formData)
        toast({ title: '创建成功', status: 'success', duration: 2000 })
      }
      onClose()
      loadRepairs()
    } catch (error: any) {
      toast({
        title: selectedRepair ? '更新失败' : '创建失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleEdit = (repair: any) => {
    setSelectedRepair(repair)
    setFormData({
      title: repair.title,
      equipmentId: repair.equipmentId,
      urgency: repair.urgency,
      description: repair.description,
    })
    onOpen()
  }

  const handleAssign = (repair: any) => {
    setSelectedRepair(repair)
    setSelectedAssignee(repair.assigneeId || '')
    setAssignModalOpen(true)
  }

  const confirmAssign = async () => {
    if (!selectedAssignee) {
      toast({ title: '请选择处理人', status: 'warning', duration: 2000 })
      return
    }
    try {
      await repairAPI.assign(selectedRepair.id, { assigneeId: selectedAssignee })
      toast({ title: '派单成功', status: 'success', duration: 2000 })
      setAssignModalOpen(false)
      loadRepairs()
    } catch (error) {
      toast({ title: '派单失败', status: 'error', duration: 2000 })
    }
  }

  const handleComplete = (repair: any) => {
    setSelectedRepair(repair)
    setCompleteData({ solution: '', cost: '' })
    setCompleteModalOpen(true)
  }

  const confirmComplete = async () => {
    try {
      await repairAPI.complete(selectedRepair.id, completeData)
      toast({ title: '维修完成', status: 'success', duration: 2000 })
      setCompleteModalOpen(false)
      loadRepairs()
    } catch (error) {
      toast({ title: '操作失败', status: 'error', duration: 2000 })
    }
  }

  const handleStart = async (repair: any) => {
    try {
      await repairAPI.start(repair.id)
      toast({ title: '已开始维修', status: 'success', duration: 2000 })
      loadRepairs()
    } catch (error: any) {
      toast({
        title: '操作失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleCancel = (repair: any) => {
    setSelectedRepair(repair)
    setCancelReason('')
    setCancelModalOpen(true)
  }

  const confirmCancel = async () => {
    if (!cancelReason.trim()) {
      toast({ title: '请填写取消原因', status: 'warning', duration: 2000 })
      return
    }
    try {
      await repairAPI.cancel(selectedRepair.id, { reason: cancelReason })
      toast({ title: '报修单已取消', status: 'success', duration: 2000 })
      setCancelModalOpen(false)
      loadRepairs()
    } catch (error: any) {
      toast({
        title: '取消失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleDelete = (id: number) => {
    setDeleteId(id)
    onDeleteOpen()
  }

  const confirmDelete = async () => {
    if (deleteId === null) return
    try {
      await repairAPI.delete(deleteId)
      toast({ title: '删除成功', status: 'success', duration: 2000 })
      onDeleteClose()
      loadRepairs()
    } catch (error) {
      toast({ title: '删除失败', status: 'error', duration: 2000 })
      onDeleteClose()
    }
  }

  const handleAdd = () => {
    setSelectedRepair(null)
    setFormData({
      title: '',
      equipmentId: equipments[0]?.id || '',
      urgency: 'medium',
      description: '',
    })
    onOpen()
  }

  return (
    <Box pt={{ base: '130px', md: '80px', xl: '80px' }}>
      <Flex justify="space-between" align="center" mb={6}>
        <Heading size="lg">故障报修</Heading>
        <Button
          leftIcon={<FiPlus />}
          colorScheme="brand"
          onClick={handleAdd}
        >
          新增报修
        </Button>
      </Flex>

      <Flex mb={6} gap={4}>
        <InputGroup maxW="300px">
          <InputLeftElement pointerEvents="none">
            <FiSearch color="gray.300" />
          </InputLeftElement>
          <Input
            placeholder="搜索报修标题/编号"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </InputGroup>
        <Select
          maxW="200px"
          placeholder="状态"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="pending">待派单</option>
          <option value="assigned">已派单</option>
          <option value="in_progress">维修中</option>
          <option value="completed">已完成</option>
          <option value="cancelled">已取消</option>
        </Select>
      </Flex>

      <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
        <Table variant="simple">
          <Thead bg="gray.50">
            <Tr>
              <Th>报修单号</Th>
              <Th>标题</Th>
              <Th>设备</Th>
              <Th>报修人</Th>
              <Th>处理人</Th>
              <Th>紧急程度</Th>
              <Th>状态</Th>
              <Th>操作</Th>
            </Tr>
          </Thead>
          <Tbody>
            {repairs.map((repair) => (
              <Tr key={repair.id}>
                <Td fontWeight="medium">{repair.requestNo}</Td>
                <Td>{repair.title}</Td>
                <Td>{repair.equipment?.name || '-'}</Td>
                <Td>{repair.reporter?.name || '-'}</Td>
                <Td>{repair.assignee?.name || '-'}</Td>
                <Td>
                  <Badge colorScheme={urgencyMap[repair.urgency]?.color || 'gray'}>
                    {urgencyMap[repair.urgency]?.label || repair.urgency}
                  </Badge>
                </Td>
                <Td>
                  <Badge colorScheme={statusMap[repair.status]?.color || 'gray'}>
                    {statusMap[repair.status]?.label || repair.status}
                  </Badge>
                </Td>
                <Td>
                  <HStack spacing={2}>
                    {repair.status === 'pending' && (
                      <>
                        <IconButton
                          icon={<FiUser />}
                          size="sm"
                          variant="ghost"
                          colorScheme="blue"
                          onClick={() => handleAssign(repair)}
                          aria-label="派单"
                        />
                        <IconButton
                          icon={<FiXCircle />}
                          size="sm"
                          variant="ghost"
                          colorScheme="red"
                          onClick={() => handleCancel(repair)}
                          aria-label="取消"
                        />
                      </>
                    )}
                    {repair.status === 'assigned' && (
                      <IconButton
                        icon={<FiPlay />}
                        size="sm"
                        variant="ghost"
                        colorScheme="cyan"
                        onClick={() => handleStart(repair)}
                        aria-label="开始维修"
                      />
                    )}
                    {repair.status === 'in_progress' && (
                      <>
                        <IconButton
                          icon={<FiCheck />}
                          size="sm"
                          variant="ghost"
                          colorScheme="green"
                          onClick={() => handleComplete(repair)}
                          aria-label="完成"
                        />
                        <IconButton
                          icon={<FiXCircle />}
                          size="sm"
                          variant="ghost"
                          colorScheme="red"
                          onClick={() => handleCancel(repair)}
                          aria-label="取消"
                        />
                      </>
                    )}
                    <IconButton
                      icon={<FiEdit />}
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(repair)}
                      aria-label="编辑"
                    />
                    <IconButton
                      icon={<FiTrash2 />}
                      size="sm"
                      variant="ghost"
                      colorScheme="red"
                      onClick={() => handleDelete(repair.id)}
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
              isDisabled={repairs.length < 10}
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
            {selectedRepair ? '编辑报修单' : '新增报修单'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <SimpleGrid columns={2} spacing={4}>
              <FormControl>
                <FormLabel>标题</FormLabel>
                <Input
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>设备</FormLabel>
                <Select
                  value={formData.equipmentId}
                  onChange={(e) =>
                    setFormData({ ...formData, equipmentId: e.target.value })
                  }
                >
                  {equipments
                    .filter((eq) => eq.status !== 'scrapped')
                    .map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.name}
                      </option>
                    ))}
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel>紧急程度</FormLabel>
                <Select
                  value={formData.urgency}
                  onChange={(e) =>
                    setFormData({ ...formData, urgency: e.target.value })
                  }
                >
                  <option value="low">低</option>
                  <option value="medium">中</option>
                  <option value="high">高</option>
                  <option value="critical">紧急</option>
                </Select>
              </FormControl>
              <FormControl gridColumn="span 2">
                <FormLabel>故障描述</FormLabel>
                <Textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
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
              {selectedRepair ? '保存' : '提交'}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={assignModalOpen} onClose={() => setAssignModalOpen(false)}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>派单</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <FormControl>
              <FormLabel>选择处理人</FormLabel>
              <Select
                value={selectedAssignee}
                onChange={(e) => setSelectedAssignee(e.target.value)}
              >
                <option value="">请选择处理人</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name || user.username}
                  </option>
                ))}
              </Select>
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setAssignModalOpen(false)}>
              取消
            </Button>
            <Button colorScheme="blue" onClick={confirmAssign}>
              确认派单
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={completeModalOpen} onClose={() => setCompleteModalOpen(false)}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>完成维修</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <SimpleGrid columns={1} spacing={4}>
              <FormControl>
                <FormLabel>维修方案</FormLabel>
                <Textarea
                  value={completeData.solution}
                  onChange={(e) =>
                    setCompleteData({ ...completeData, solution: e.target.value })
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>维修费用</FormLabel>
                <Input
                  type="number"
                  value={completeData.cost}
                  onChange={(e) =>
                    setCompleteData({ ...completeData, cost: e.target.value })
                  }
                  placeholder="请输入维修费用"
                />
              </FormControl>
            </SimpleGrid>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setCompleteModalOpen(false)}>
              取消
            </Button>
            <Button colorScheme="green" onClick={confirmComplete}>
              确认完成
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={cancelModalOpen} onClose={() => setCancelModalOpen(false)}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>取消报修单</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <FormControl>
              <FormLabel>取消原因</FormLabel>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="请填写取消原因（必填）"
              />
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setCancelModalOpen(false)}>
              返回
            </Button>
            <Button colorScheme="red" onClick={confirmCancel}>
              确认取消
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
              确定要删除此报修单吗？此操作不可撤销。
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
